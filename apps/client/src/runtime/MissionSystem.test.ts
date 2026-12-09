import { describe, expect, it, vi } from 'vitest';
import { captureTuning, ghostCatalog, missionCatalog } from '@da-hanh/content';
import {
  MemoryMissionSettlement,
  MissionSystem,
  type MissionSettlementStore,
} from '@da-hanh/game-core';
import type { CaptureAction, MissionAction, MissionCatalog } from '@da-hanh/shared';

const ghost = ghostCatalog.ghosts[0]!;
function fixture(
  options: {
    players?: string[];
    catalog?: MissionCatalog;
    store?: MissionSettlementStore;
    id?: string;
  } = {},
) {
  const catalog = options.catalog ?? missionCatalog,
    players = options.players ?? ['a'];
  const ledger = options.store ?? new MemoryMissionSettlement();
  const system = new MissionSystem(
    options.id ?? 'mission-test',
    catalog,
    { ghost, capture: captureTuning },
    ledger,
  );
  for (const p of players) expect(system.addActor(p)).toBe(true);
  const sequence = new Map<string, number>();
  const send = (action: MissionAction, actorId = 'a', revision = system.snapshot().revision) => {
    const seq = (sequence.get(actorId) ?? 0) + 1;
    sequence.set(actorId, seq);
    return system.command(actorId, {
      missionId: system.id,
      sequence: seq,
      expectedRevision: revision,
      action,
    });
  };
  const ok = (action: MissionAction, actorId = 'a') =>
    expect(send(action, actorId)).toMatchObject({ ok: true, error: null });
  const tick = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds * 30); i++) system.step(1 / 30);
  };
  const start = (
    definitionId = 'collection',
    difficulty: 'guided' | 'standard' | 'unstable' = 'standard',
  ) => {
    ok({ type: 'prepare' });
    ok({ type: 'configure', definitionId, difficulty });
    for (const p of players) ok({ type: 'ready' }, p);
    ok({ type: 'deploy' });
    expect(system.addActor('late')).toBe(false);
    tick(1);
    expect(system.snapshot().time).toBe(0);
    for (const p of players) ok({ type: 'loaded' }, p);
    expect(system.snapshot().phase).toBe('Exploring');
  };
  const move = (nodeId: string, actorId = 'a') => {
    ok({ type: 'move', nodeId }, actorId);
    tick(catalog.rules.travelSeconds);
  };
  const task = (actorId = 'a') => {
    ok({ type: 'task' }, actorId);
    tick(catalog.rules.taskSeconds);
  };
  const deposit = (itemId: string, actorId = 'a') => {
    ok({ type: 'deposit', itemId }, actorId);
    tick(catalog.rules.depositSeconds);
  };
  const bell = () => {
    move('platform');
    ok({ type: 'pickup', itemId: 'bell' });
    move('entry');
    deposit('bell');
  };
  const launch = () => {
    ok({ type: 'launch', confirmedRevision: system.snapshot().revision });
    tick(catalog.rules.launchHoldSeconds + catalog.rules.countdownSeconds);
  };
  const capture = () => {
    const c = (action: CaptureAction) =>
      ok({ type: 'capture', attempt: system.snapshot().capture.attempt, action });
    c({ type: 'detect' });
    c({ type: 'scan' });
    tick(captureTuning.base.scanSeconds + 0.2);
    c({ type: 'identify', speciesId: ghost.id });
    c({ type: 'stabilize' });
    tick(captureTuning.base.stabilizeSeconds + 0.2);
    c({
      type: 'adjust',
      frequency: ghost.capture.frequency,
      phase: system.snapshot().capture.target!.phase,
    });
    c({ type: 'start' });
    const lock = system.snapshot().capture.rules.lockSeconds;
    tick(lock + 0.2);
    tick(lock + 0.2);
    for (const symbol of system.snapshot().capture.target!.symbols) c({ type: 'symbol', symbol });
    for (let i = 0; i < captureTuning.base.rhythmBeats; i++) {
      tick(system.snapshot().capture.rules.beatSeconds);
      c({ type: 'beat' });
    }
    c({ type: 'ready' });
    tick(lock + 0.2);
    c({ type: 'seal' });
    expect(system.snapshot().capture.result?.outcome).toBe('captured');
    return system.snapshot().cargo.find((cargo) => cargo.kind === 'spirit')!.id;
  };
  return { system, ledger, send, ok, tick, start, move, task, deposit, bell, launch, capture };
}

describe('Mission and extraction authority', () => {
  it('completes collection + real capture, freezes the manifest and settles all six reward factors exactly once', () => {
    const f = fixture();
    f.start('collection', 'unstable');
    f.bell();
    f.move('platform');
    f.move('ghost');
    const seal = f.capture();
    expect(f.system.snapshot().objectives.find((o) => o.metric === 'spirits')?.current).toBe(0);
    f.move('platform');
    f.move('entry');
    f.deposit(seal);
    f.launch();
    const manifest = f.system.snapshot().manifest!;
    expect(manifest).toMatchObject({ outcome: 'Success', returned: 1, difficulty: 1.2 });
    expect(manifest.cargo.map((c) => c.id).sort()).toEqual(['bell', seal].sort());
    expect(f.send({ type: 'withdraw', itemId: 'bell' }).error).toBe('phase');
    f.ok({ type: 'settle' });
    const reward = f.system.snapshot().rewards[0]!;
    expect(reward.breakdown).toEqual({
      artifacts: 240,
      spirits: 80,
      objectives: 125,
      members: 10,
      multiplier: 1.2,
    });
    expect(reward.credits).toBe(Math.floor((240 + 80 + 125 + 10) * 1.2));
    expect(reward.research).toBe(20 + ghost.evidence.length * 5);
    f.ok({ type: 'settle' });
    f.tick(100);
    expect(f.system.snapshot().rewards[0]).toEqual(reward);
    expect((f.ledger as MemoryMissionSettlement).balance('a')).toEqual({
      credits: reward.credits,
      research: reward.research,
    });
    expect(f.system.snapshot().manifest).toEqual(manifest);
    manifest.cargo[0]!.nodeId = 'tampered';
    expect(f.system.snapshot().manifest!.cargo[0]!.nodeId).toBe('entry');
  });
  it('requires location and custody; withdrawal reverses objectives and invalidates an old early-launch confirmation', () => {
    const f = fixture();
    f.start();
    f.move('platform');
    f.ok({ type: 'pickup', itemId: 'bell' });
    expect(f.send({ type: 'deposit', itemId: 'bell' }).error).toBe('position');
    f.move('entry');
    f.deposit('bell');
    expect(f.system.snapshot().objectives.find((o) => o.metric === 'artifactValue')?.state).toBe(
      'Satisfied',
    );
    const old = f.system.snapshot().revision;
    f.ok({ type: 'withdraw', itemId: 'bell' });
    expect(f.system.snapshot().objectives.find((o) => o.metric === 'artifactValue')?.state).toBe(
      'Pending',
    );
    expect(f.send({ type: 'launch', confirmedRevision: old }).error).toBe('confirmation');
    f.launch();
    expect(f.system.snapshot().manifest).toMatchObject({ outcome: 'Withdrawn', cargo: [] });
    f.ok({ type: 'settle' });
    expect(f.system.snapshot().rewards[0]!.breakdown).toMatchObject({
      artifacts: 0,
      spirits: 0,
      objectives: 0,
    });
  });
  it('supports partial extraction, rescues downed onboard members and gives no cargo rewards to outsiders', () => {
    const f = fixture({ players: ['a', 'b', 'c'] });
    f.start('research');
    f.move('platform');
    f.move('archive');
    f.task();
    f.move('platform');
    f.move('entry');
    f.move('platform', 'b');
    f.system.down('c');
    f.launch();
    expect(f.system.snapshot().manifest).toMatchObject({ outcome: 'Success', returned: 2 });
    expect(f.system.snapshot().manifest!.players.map((p) => [p.id, p.status])).toEqual([
      ['a', 'Extracted'],
      ['b', 'LeftBehind'],
      ['c', 'Extracted'],
    ]);
    f.ok({ type: 'settle' });
    expect(f.system.snapshot().rewards.find((r) => r.playerId === 'b')).toMatchObject({
      credits: 0,
      research: 5,
    });
    expect(f.system.snapshot().rewards.find((r) => r.playerId === 'c')!.credits).toBeGreaterThan(0);
  });
  it('does not save escrow on deadline, wipe or anomaly terminal', () => {
    for (const reason of ['deadline', 'wipe', 'anomaly'] as const) {
      const f = fixture();
      f.start();
      f.bell();
      if (reason === 'deadline') f.tick(600);
      if (reason === 'wipe') {
        f.system.down('a');
        f.ok({ type: 'revive', targetId: 'a' });
        f.tick(missionCatalog.rules.reviveSeconds);
        f.system.down('a');
        f.tick(0.1);
      }
      if (reason === 'anomaly') f.system.endAnomalyCycle();
      expect(f.system.snapshot().manifest).toMatchObject({ outcome: 'Lost', reason, cargo: [] });
      f.ok({ type: 'settle' });
      expect(f.system.snapshot().rewards[0]!.credits).toBe(0);
    }
  });
  it('accepts launch exactly at deadline, rejects later launch and gives hazards priority over commit', () => {
    const clone = structuredClone(missionCatalog);
    const duration = clone.rules.launchHoldSeconds + clone.rules.countdownSeconds;
    for (const offset of [0, -1 / 30]) {
      const f = fixture({
        catalog: { ...clone, rules: { ...clone.rules, deadlineSeconds: duration + offset } },
      });
      f.start('research');
      f.launch();
      expect(f.system.snapshot().manifest?.outcome).toBe(offset === 0 ? 'Withdrawn' : 'Lost');
    }
    const f = fixture();
    f.start();
    f.ok({ type: 'launch', confirmedRevision: f.system.snapshot().revision });
    f.tick(6.9);
    f.system.down('a');
    f.tick(0.1);
    expect(f.system.snapshot().manifest).toBeNull();
    expect(f.system.snapshot().phase).toBe('Exploring');
  });
  it('cancels on operator disconnect, retains actor state on reconnect and expires grace without resetting quota', () => {
    const f = fixture({ players: ['a', 'b'] });
    f.start();
    f.bell();
    f.ok({ type: 'launch', confirmedRevision: f.system.snapshot().revision });
    f.tick(3);
    f.system.disconnect('a');
    expect(f.system.snapshot().launch).toBeNull();
    expect(f.system.snapshot().phase).toBe('Exploring');
    f.tick(2);
    expect(f.system.reconnect('a')).toBe(true);
    expect(f.system.snapshot().cargo.find((c) => c.id === 'bell')?.custody).toBe('escrow');
    f.system.disconnect('b');
    f.tick(21);
    expect(f.system.reconnect('b')).toBe(false);
    f.launch();
    expect(f.system.snapshot().manifest!.players.find((p) => p.id === 'b')?.status).toBe(
      'Abandoned',
    );
    const all = fixture();
    all.start();
    all.system.disconnect('a');
    all.tick(21);
    expect(all.system.snapshot().manifest).toMatchObject({
      outcome: 'Abandoned',
      reason: 'disconnect',
      cargo: [],
    });
  });
  it('extracts a disconnected onboard entity in grace; disconnection after commit cannot erase settlement', () => {
    const f = fixture({ players: ['a', 'b'] });
    f.start('research');
    f.system.disconnect('b');
    f.launch();
    expect(f.system.snapshot().manifest!.players.find((p) => p.id === 'b')?.status).toBe(
      'Extracted',
    );
    const saved = f.system.snapshot().manifest;
    f.system.disconnect('a');
    f.ok({ type: 'settle' });
    expect(f.system.snapshot().manifest).toEqual(saved);
    expect(f.system.snapshot().rewards.find((r) => r.playerId === 'b')!.credits).toBe(20);
  });
  it('prevents late joins, resets ready on config changes and aborts a missing load gate without starting the timer', () => {
    const f = fixture();
    f.ok({ type: 'prepare' });
    f.ok({ type: 'ready' });
    f.ok({ type: 'configure', definitionId: 'research', difficulty: 'standard' });
    expect(f.send({ type: 'deploy' }).error).toBe('notReady');
    f.ok({ type: 'ready' });
    f.ok({ type: 'deploy' });
    f.tick(21);
    expect(f.system.snapshot()).toMatchObject({
      time: 0,
      phase: 'Failed',
      manifest: { outcome: 'SystemAbort' },
    });
    f.ok({ type: 'settle' });
    expect(f.system.snapshot().rewards[0]).toMatchObject({ credits: 0, research: 0 });
  });
  it('reveals hidden objectives on discovery, expires timed optional objectives and supports concurrent cooperative tasks', () => {
    const f = fixture({ players: ['a', 'b'] });
    f.start('research');
    expect(f.system.snapshot().objectives.some((o) => o.hidden)).toBe(false);
    f.move('platform');
    f.move('archive');
    f.move('secret');
    f.task();
    expect(f.system.snapshot().objectives.find((o) => o.hidden)?.state).toBe('Satisfied');
    f.tick(121);
    expect(f.system.snapshot().objectives.find((o) => o.withinSeconds)?.state).toBe('Impossible');
    f.move('archive');
    f.move('platform');
    f.move('relay');
    f.move('platform', 'b');
    f.move('relay', 'b');
    f.ok({ type: 'task' });
    f.tick(1);
    f.ok({ type: 'task' }, 'b');
    f.tick(3);
    expect(f.system.snapshot().objectives.find((o) => o.participants === 2)?.state).toBe(
      'Satisfied',
    );
  });
  it('handles every template with facts from actual actions; training grants nothing', () => {
    for (const definitionId of [
      'research',
      'exploration',
      'transport',
      'stabilization',
      'support',
      'story',
      'training',
    ]) {
      const f = fixture();
      f.start(definitionId);
      f.move('platform');
      if (['research', 'training', 'exploration', 'transport'].includes(definitionId)) {
        f.move('archive');
        if (definitionId === 'exploration') {
          f.move('secret');
          f.task();
          f.move('archive');
        } else if (definitionId === 'transport') f.ok({ type: 'pickup', itemId: 'special-case' });
        else f.task();
        f.move('platform');
      }
      if (definitionId === 'stabilization') {
        f.move('relay');
        f.task();
        f.move('platform');
      }
      if (definitionId === 'support') {
        f.move('relay');
        f.tick(12);
        f.ok({ type: 'revive', targetId: 'a' });
        f.tick(3);
        f.move('platform');
      }
      if (definitionId === 'story') {
        f.move('ghost');
        f.task();
        f.move('platform');
      }
      f.move('entry');
      if (definitionId === 'transport') f.deposit('special-case');
      f.launch();
      expect(f.system.snapshot().manifest?.outcome, definitionId).toBe('Success');
      f.ok({ type: 'settle' });
      if (definitionId === 'training')
        expect(f.system.snapshot().rewards[0]).toMatchObject({ credits: 0, research: 0 });
    }
  });
  it('does not duplicate a pickup on replay or stale competing intents; disposal stops simulation', () => {
    const f = fixture({ players: ['a', 'b'] });
    f.start();
    f.move('platform');
    f.move('platform', 'b');
    const s = f.system.snapshot(),
      command = {
        missionId: s.id,
        sequence: 100,
        expectedRevision: s.revision,
        action: { type: 'pickup', itemId: 'bell' },
      } as const;
    const first = f.system.command('a', command);
    expect(f.system.command('a', command)).toEqual(first);
    expect(f.send({ type: 'pickup', itemId: 'bell' }, 'b', s.revision).error).toBe('stale');
    expect(f.system.snapshot().cargo.filter((c) => c.owner === 'a')).toHaveLength(1);
    f.system.dispose();
    const time = f.system.snapshot().time;
    f.tick(10);
    expect(f.system.snapshot().time).toBe(time);
  });
  it('does not pay a confirmed discovery again in another mission, even after a failure', () => {
    const ledger = new MemoryMissionSettlement();
    const f = fixture({ store: ledger });
    f.start('research');
    f.move('platform');
    f.move('archive');
    f.task();
    f.system.endAnomalyCycle();
    f.ok({ type: 'settle' });
    expect(ledger.balance('a').research).toBe(5);
    const replay = fixture({ store: ledger, id: 'mission-next' });
    replay.start('research');
    replay.move('platform');
    replay.move('archive');
    replay.task();
    replay.system.endAnomalyCycle();
    replay.ok({ type: 'settle' });
    expect(ledger.balance('a').research).toBe(5);
  });
  it('drops the same held item on disconnect and preserves battery and tokens on reconnect', () => {
    const f = fixture();
    f.start();
    f.move('platform');
    f.ok({ type: 'pickup', itemId: 'bell' });
    const actor = f.system.snapshot().actors[0]!;
    f.system.disconnect('a');
    expect(f.system.snapshot().cargo.find((c) => c.id === 'bell')).toMatchObject({
      custody: 'world',
      owner: null,
      nodeId: 'platform',
      value: 240,
    });
    f.tick(1);
    expect(f.system.reconnect('a')).toBe(true);
    expect(f.system.snapshot().actors[0]).toMatchObject({
      battery: actor.battery,
      tokens: actor.tokens,
      nodeId: actor.nodeId,
    });
    f.ok({ type: 'pickup', itemId: 'bell' });
    expect(f.system.snapshot().cargo.filter((c) => c.id === 'bell')).toHaveLength(1);
  });
  it('supports a teammate through a locked revive channel and consumes only the recipient token', () => {
    const f = fixture({ players: ['a', 'b'] });
    f.start('support');
    f.system.down('b');
    f.ok({ type: 'revive', targetId: 'b' });
    expect(f.send({ type: 'revive', targetId: 'b' }, 'b').error).toBe('busy');
    f.tick(missionCatalog.rules.reviveSeconds);
    expect(f.system.snapshot().actors.find((a) => a.id === 'a')?.tokens).toBe(1);
    expect(f.system.snapshot().actors.find((a) => a.id === 'b')).toMatchObject({
      status: 'Active',
      tokens: 0,
    });
    expect(f.system.snapshot().objectives.find((o) => o.required)?.state).toBe('Satisfied');
    f.launch();
    expect(f.system.snapshot().manifest).toMatchObject({ outcome: 'Success', returned: 2 });
  });
  it('applies failure discovery cap without marking unpaid codes as paid', () => {
    const ledger = new MemoryMissionSettlement();
    for (let i = 0; i < 3; i++) {
      const f = fixture({ store: ledger, id: `failure-${i}` });
      f.start('capture');
      f.move('platform');
      f.move('ghost');
      f.capture();
      f.system.endAnomalyCycle();
      f.ok({ type: 'settle' });
      const paid = f.system.snapshot().rewards[0]!;
      expect(paid.credits).toBe(0);
      expect(paid.research).toBe(
        i === 0 ? 10 : i === 1 ? Math.max(0, ghost.evidence.length - 2) * 5 : 0,
      );
    }
    expect(ledger.balance('a').research).toBe(ghost.evidence.length * 5);
  });
  it('snapshots tuning and requires a valid definition before a mission can exist', () => {
    const mutable = structuredClone(missionCatalog);
    const f = fixture({ catalog: mutable });
    // A deployment/config reload cannot change an existing mission's clock or rewards.
    Object.assign(mutable.rules, { deadlineSeconds: 1, returnBonus: 9999 });
    f.start();
    f.tick(2);
    expect(f.system.snapshot().manifest).toBeNull();
    f.launch();
    f.ok({ type: 'settle' });
    expect(f.system.snapshot().rewards[0]!.credits).toBe(10);
    expect(
      () =>
        new MissionSystem('bad', missionCatalog, {
          ghost,
          capture: captureTuning,
          definitionId: 'missing',
        }),
    ).toThrow('Invalid mission content');
  });
  it('can retry settlement repository failure using the frozen manifest', () => {
    const memory = new MemoryMissionSettlement();
    const settle = vi
      .fn()
      .mockImplementationOnce(() => {
        throw new Error('storage unavailable');
      })
      .mockImplementation((m) => memory.settle(m));
    const f = fixture({ store: { settle } });
    f.start();
    f.launch();
    expect(f.send({ type: 'settle' }).error).toBe('settlement');
    expect(f.system.snapshot().phase).toBe('Completed');
    f.ok({ type: 'settle' });
    f.ok({ type: 'settle' });
    expect(memory.balance('a').credits).toBe(10);
  });
});
