import { describe, expect, it } from 'vitest';
import { multiplayerTuning, missionCatalog, ghostCatalog } from '@da-hanh/content';
import { neutralInput } from '@da-hanh/game-core';
import type { CharacterRoleId, MissionAction, TeamAction, PlayerState } from '@da-hanh/shared';
import { teamCommandSchema, missionCommandSchema } from '@da-hanh/protocol';
import { MatchSimulation } from './MatchSimulation.js';
import { interestedState } from './Replication.js';
import { RoomController } from './RoomController.js';

function fixture(
  roles: readonly CharacterRoleId[] = ['scout', 'technician', 'researcher', 'carrier'],
) {
  const roster: PlayerState[] = roles.map((character, i) => ({
    id: `p${i}`,
    name: `Crew ${i}`,
    character,
    connected: true,
    loaded: true,
    ready: true,
    equipment: multiplayerTuning.defaultEquipment,
  }));
  const match = new MatchSimulation('coop', roster, 'collection', 'standard', multiplayerTuning);
  let sequence = 0;
  const act = (id: string, action: MissionAction) =>
    match.command(id, {
      missionId: 'coop',
      sequence: ++sequence,
      expectedRevision: match.snapshot().revision,
      action,
    });
  const team = (id: string, action: TeamAction) =>
    match.team(id, {
      roomId: 'coop',
      sequence: ++sequence,
      action,
    });
  const tick = (seconds: number) => {
    for (let i = 0; i < Math.ceil(seconds * 30); i++) match.step(1 / 30);
  };
  const travel = (ids: readonly string[], nodeId: string) => {
    for (const id of ids) expect(act(id, { type: 'move', nodeId }).ok).toBe(true);
    tick(2.1);
  };
  const snapshot = () => match.snapshot();
  const capture = (id: string, action: Extract<MissionAction, { type: 'capture' }>['action']) =>
    act(id, { type: 'capture', attempt: snapshot().capture.attempt, action });
  const prepareCapture = (id = 'p0') => {
    expect(capture(id, { type: 'detect' }).ok).toBe(true);
    expect(capture(id, { type: 'scan' }).ok).toBe(true);
    tick(snapshot().capture.rules.scanSeconds + 0.1);
    expect(capture(id, { type: 'identify', speciesId: ghostCatalog.ghosts[0]!.id }).ok).toBe(true);
    expect(capture(id, { type: 'stabilize' }).ok).toBe(true);
    tick(snapshot().capture.rules.stabilizeSeconds + 0.1);
    const target = snapshot().capture.target!;
    expect(
      capture(id, { type: 'adjust', frequency: target.frequency, phase: target.phase }).ok,
    ).toBe(true);
    expect(capture(id, { type: 'start' }).ok).toBe(true);
  };
  const paired = () => {
    travel(['p0', 'p1'], 'platform');
    expect(act('p0', { type: 'pickup', itemId: 'bell' }).ok).toBe(true);
    expect(act('p0', { type: 'carryOffer', itemId: 'bell' }).ok).toBe(true);
    expect(act('p1', { type: 'carryJoin', itemId: 'bell' }).ok).toBe(true);
  };
  const input = (id: string, moveX: number, seq?: number) => {
    const w = match.world.snapshot(),
      p = w.players[id]!;
    return match.input(id, {
      roomId: 'coop',
      epoch: p.epoch,
      serverTick: w.tick,
      inputs: [{ ...neutralInput(seq ?? p.acknowledgedInput + 1), moveX }],
    });
  };
  for (const p of roster) expect(act(p.id, { type: 'loaded' }).ok).toBe(true);
  return { match, act, team, tick, travel, snapshot, capture, prepareCapture, paired, input };
}

describe('cooperative interaction integration: mission + world + team authority', () => {
  for (const count of [1, 2, 3, 4])
    it(`supports ${count} players with shared objectives and server-owned pings`, () => {
      const f = fixture(
        ['scout', 'technician', 'researcher', 'carrier'].slice(0, count) as CharacterRoleId[],
      );
      const rev = f.snapshot().revision;
      expect(f.team('p0', { type: 'ping', kind: 'artifact' }).ok).toBe(true);
      expect(f.match.cooperation.snapshot().signals[0]).toMatchObject({
        actorId: 'p0',
        nodeId: 'entry',
        position: f.match.world.snapshot().players.p0!.position,
      });
      expect(f.snapshot().revision).toBe(rev);
      expect(f.snapshot().actors).toHaveLength(count);
      expect(f.act('p0', { type: 'launch', confirmedRevision: f.snapshot().revision }).ok).toBe(
        true,
      );
      f.tick(missionCatalog.rules.launchHoldSeconds + missionCatalog.rules.countdownSeconds + 0.2);
      expect(f.snapshot().manifest!.returned).toBe(count);
      expect(f.snapshot().manifest!.players.every((p) => p.status === 'Extracted')).toBe(true);
      f.match.dispose();
    });
  it('rejects impersonation, arbitrary text, coordinates, voice recordings and unknown carry payloads at the protocol boundary', () => {
    const base = { roomId: 'coop', sequence: 1, action: { type: 'ping', kind: 'here' } };
    expect(teamCommandSchema.safeParse(base).success).toBe(true);
    for (const payload of [
      { ...base, actorId: 'p1' },
      { ...base, position: { x: 1, y: 1, z: 1 } },
      { ...base, action: { type: 'chat', message: 'arbitrary player text' } },
      { ...base, action: { type: 'voice', recording: 'audio' } },
      { ...base, sequence: Infinity },
      { ...base, action: { type: 'ping', kind: 'fake' } },
    ])
      expect(teamCommandSchema.safeParse(payload).success).toBe(false);
    expect(
      missionCommandSchema.safeParse({
        missionId: 'coop',
        sequence: 1,
        expectedRevision: 0,
        action: { type: 'carryJoin', itemId: 'bell', owner: 'p1' },
      }).success,
    ).toBe(false);
  });
  it('rate-limits across ping/chat/emote, replaces markers, expires signals and rejects replay without mutating mission consent', () => {
    const f = fixture();
    expect(f.team('p0', { type: 'chat', message: 'follow' }).ok).toBe(true);
    expect(f.team('p0', { type: 'emote', emote: 'wave' }).error).toBe('cooldown');
    f.tick(1.1);
    expect(f.team('p0', { type: 'ping', kind: 'here' }).ok).toBe(true);
    f.tick(1.1);
    expect(f.team('p0', { type: 'ping', kind: 'danger' }).ok).toBe(true);
    expect(f.match.cooperation.snapshot().signals.filter((s) => s.type === 'ping')).toHaveLength(1);
    const revision = f.snapshot().revision;
    expect(
      f.match.team('p0', { roomId: 'coop', sequence: 1, action: { type: 'chat', message: 'yes' } })
        .error,
    ).toBe('invalid');
    expect(
      f.match.team('intruder', {
        roomId: 'coop',
        sequence: 999,
        action: { type: 'ping', kind: 'help' },
      }).ok,
    ).toBe(false);
    expect(f.snapshot().revision).toBe(revision);
    f.tick(8.1);
    expect(f.match.cooperation.snapshot().signals).toEqual([]);
    f.match.dispose();
  });
  it('requires a carry invitation, free hands and reach, caps at two, shares travel and accepts either carrier releasing', () => {
    const f = fixture();
    f.travel(['p0', 'p1', 'p2'], 'platform');
    expect(f.act('p0', { type: 'pickup', itemId: 'bell' }).ok).toBe(true);
    expect(f.act('p1', { type: 'carryJoin', itemId: 'bell' }).ok).toBe(false);
    expect(f.act('p0', { type: 'carryOffer', itemId: 'bell' }).ok).toBe(true);
    expect(f.act('p3', { type: 'carryJoin', itemId: 'bell' }).error).toBe('position');
    expect(f.act('p1', { type: 'carryJoin', itemId: 'bell' }).ok).toBe(true);
    expect(f.act('p2', { type: 'carryJoin', itemId: 'bell' }).ok).toBe(false);
    expect(f.act('p1', { type: 'move', nodeId: 'entry' }).ok).toBe(false);
    expect(f.act('p1', { type: 'task' }).ok).toBe(false);
    f.travel(['p0'], 'entry');
    expect(f.snapshot().actors.find((a) => a.id === 'p1')!.nodeId).toBe('entry');
    expect(f.snapshot().cargo.find((c) => c.id === 'bell')).toMatchObject({
      contributors: ['p0', 'p1'],
      partnerId: 'p1',
      nodeId: 'entry',
    });
    expect(f.act('p1', { type: 'drop', itemId: 'bell' }).ok).toBe(true);
    expect(f.snapshot().cargo[0]).toMatchObject({ custody: 'world', owner: null, partnerId: null });
    expect(f.snapshot().channels).toEqual([]);
    expect(f.act('p1', { type: 'pickup', itemId: 'bell' }).ok).toBe(true);
    f.match.dispose();
  });
  for (const releasing of ['p0', 'p1'])
    it(`lets ${releasing} safely release a pair during travel and cancels both transitions`, () => {
      const f = fixture();
      f.paired();
      expect(f.act('p0', { type: 'move', nodeId: 'entry' }).ok).toBe(true);
      f.tick(0.5);
      expect(f.act(releasing, { type: 'drop', itemId: 'bell' }).ok).toBe(true);
      f.tick(2.1);
      expect(
        f
          .snapshot()
          .actors.filter((a) => ['p0', 'p1'].includes(a.id))
          .every((a) => a.nodeId === 'platform'),
      ).toBe(true);
      expect(f.snapshot().channels).toEqual([]);
      expect(f.snapshot().cargo[0]).toMatchObject({
        custody: 'world',
        owner: null,
        partnerId: null,
      });
      f.match.dispose();
    });
  for (const leaving of ['p0', 'p1'])
    it(`drops a pair atomically when ${leaving} disconnects and reconnects without restoring custody`, () => {
      const f = fixture();
      f.paired();
      const pose = f.match.world.snapshot().artifacts.bell!.position;
      f.match.disconnect(leaving);
      expect(f.snapshot().cargo[0]).toMatchObject({
        custody: 'world',
        owner: null,
        partnerId: null,
      });
      expect(f.match.world.snapshot().artifacts.bell!.position.x).toBe(pose.x);
      expect(f.match.reconnect(leaving)).toBe(true);
      expect(f.snapshot().cargo.filter((c) => c.id === 'bell')).toHaveLength(1);
      expect(f.snapshot().cargo[0]!.owner).toBeNull();
      f.match.dispose();
    });
  it('moves world artifacts deterministically within the chamber and stops wandering while carried or deposited', () => {
    const f = fixture();
    const before = f.match.world.snapshot().artifacts.bell!.position;
    f.tick(1);
    const after = f.match.world.snapshot().artifacts.bell!.position;
    expect(after.x).not.toBe(before.x);
    expect(Math.abs(after.x - before.x)).toBeLessThanOrEqual(
      multiplayerTuning.cooperation.wanderingRadius,
    );
    f.paired();
    f.travel(['p0'], 'entry');
    expect(f.act('p0', { type: 'deposit', itemId: 'bell' }).ok).toBe(true);
    f.tick(1.1);
    const escrow = f.match.world.snapshot().artifacts.bell;
    f.tick(1);
    expect(f.match.world.snapshot().artifacts.bell).toEqual(escrow);
    expect(f.act('p1', { type: 'withdraw', itemId: 'bell' }).error).toBe('custody');
    f.match.dispose();
  });
  it('releases AFK carry/channel participation, ignores neutral heartbeat inputs and permits active return', () => {
    const f = fixture();
    f.paired();
    for (let i = 0; i < 610; i++) {
      f.input('p1', 0);
      if (i % 10 === 0) f.team('p0', { type: 'chat', message: 'wait' });
      f.tick(0.1);
    }
    expect(f.match.cooperation.snapshot().members.p1!.afk).toBe(true);
    expect(f.match.cooperation.snapshot().members.p0!.afk).toBe(false);
    expect(f.snapshot().cargo[0]).toMatchObject({ custody: 'world', partnerId: null });
    expect(f.team('p1', { type: 'ping', kind: 'here' }).ok).toBe(true);
    expect(f.match.cooperation.snapshot().members.p1!.afk).toBe(false);
    f.match.dispose();
  });
  it('uses simultaneous cooperative task participation to satisfy a shared objective once', () => {
    const f = fixture();
    f.travel(['p0', 'p1'], 'platform');
    f.travel(['p0', 'p1'], 'relay');
    expect(f.act('p0', { type: 'task' }).ok).toBe(true);
    f.tick(0.2);
    expect(f.act('p1', { type: 'task' }).ok).toBe(true);
    f.tick(3.1);
    expect(f.snapshot().objectives.find((o) => o.id === 'joint-relay')).toMatchObject({
      current: 1,
      state: 'Satisfied',
    });
    f.match.dispose();
  });
  it('rescues a downed teammate once, allows their distress ping, and consumes their token only on completion', () => {
    const f = fixture();
    f.travel(['p0', 'p1'], 'platform');
    f.travel(['p0'], 'relay');
    f.tick(missionCatalog.rules.hazardSeconds + 0.1);
    expect(f.snapshot().actors[0]!.status).toBe('Downed');
    expect(f.team('p0', { type: 'ping', kind: 'help' }).ok).toBe(true);
    expect(f.team('p0', { type: 'emote', emote: 'cheer' }).ok).toBe(false);
    expect(f.input('p0', 1)).toBe(false);
    expect(f.act('p1', { type: 'revive', targetId: 'p0' }).error).toBe('position');
    f.travel(['p1'], 'relay');
    expect(f.act('p1', { type: 'revive', targetId: 'p0' }).ok).toBe(true);
    expect(f.snapshot().actors[0]!.tokens).toBe(1);
    f.tick(3.1);
    expect(f.snapshot().actors[0]).toMatchObject({ status: 'Active', tokens: 0 });
    expect(f.act('p1', { type: 'revive', targetId: 'p0' }).ok).toBe(false);
    f.match.dispose();
  });
  it('automatically spectates after bleedout, validates target changes and never lets spectators interact', () => {
    const f = fixture();
    f.travel(['p0'], 'platform');
    f.travel(['p0'], 'relay');
    f.tick(missionCatalog.rules.hazardSeconds + missionCatalog.rules.bleedoutSeconds + 0.2);
    expect(f.snapshot().actors[0]!.status).toBe('Lost');
    expect(f.match.cooperation.snapshot().members.p0!.spectating).toBe('p1');
    expect(f.team('p0', { type: 'spectate', targetId: 'p2' }).ok).toBe(true);
    expect(f.team('p0', { type: 'spectate', targetId: 'intruder' }).ok).toBe(false);
    expect(f.team('p1', { type: 'spectate', targetId: 'p2' }).ok).toBe(false);
    expect(f.team('p0', { type: 'chat', message: 'yes' }).ok).toBe(false);
    expect(f.act('p0', { type: 'pickup', itemId: 'bell' }).ok).toBe(false);
    f.match.disconnect('p2');
    f.tick(0.1);
    expect(f.match.cooperation.snapshot().members.p0!.spectating).toBe('p1');
    f.match.dispose();
  });
  it('shares a scout return route and preserves cooperative cooldowns through reconnect', () => {
    const f = fixture();
    f.travel(['p0', 'p1'], 'platform');
    expect(f.team('p0', { type: 'ability', targetId: 'p1' }).ok).toBe(true);
    expect(f.snapshot().actors[0]!.character!.trail).toEqual(['platform', 'entry']);
    const readyAt = f.match.cooperation.snapshot().members.p0!.abilityReadyAt;
    f.match.disconnect('p0');
    f.match.reconnect('p0');
    expect(f.match.cooperation.snapshot().members.p0!.abilityReadyAt).toBe(readyAt);
    expect(f.team('p0', { type: 'ability', targetId: 'p1' }).error).toBe('cooldown');
    f.match.dispose();
  });
  it('transfers technician battery conservatively and rejects useless or distant support without cooldown', () => {
    const f = fixture();
    expect(f.team('p1', { type: 'ability', targetId: 'p0' }).error).toBe('conditions');
    expect(f.match.cooperation.snapshot().members.p1!.abilityReadyAt).toBe(0);
    f.travel(['p0'], 'platform');
    f.travel(['p0'], 'ghost');
    f.prepareCapture();
    expect(f.team('p1', { type: 'ability', targetId: 'p0' }).error).toBe('position');
    f.travel(['p1'], 'platform');
    f.travel(['p1'], 'ghost');
    const before = f.snapshot().actors.map((a) => a.battery);
    expect(f.team('p1', { type: 'ability', targetId: 'p0' }).ok).toBe(true);
    const after = f.snapshot().actors.map((a) => a.battery);
    expect(after[0]! - before[0]!).toBeCloseTo(before[1]! - after[1]!, 8);
    expect(after[0]).toBe(100);
    expect(f.team('p1', { type: 'ability', targetId: 'p0' }).error).toBe('cooldown');
    f.match.dispose();
  });
  it('caps carrier support on a teammate channel, with no effect or cooldown for repeated stacking', () => {
    const f = fixture(['scout', 'carrier', 'carrier']);
    f.travel(['p0'], 'platform');
    expect(f.act('p0', { type: 'pickup', itemId: 'bell' }).ok).toBe(true);
    f.travel(['p0'], 'entry');
    expect(f.act('p0', { type: 'deposit', itemId: 'bell' }).ok).toBe(true);
    const duration = f.snapshot().channels[0]!.duration;
    expect(f.team('p1', { type: 'ability', targetId: 'p0' }).ok).toBe(true);
    expect(f.snapshot().channels[0]!.duration).toBeCloseTo(duration * 0.8);
    expect(f.team('p2', { type: 'ability', targetId: 'p0' }).error).toBe('conditions');
    expect(f.match.cooperation.snapshot().members.p2!.abilityReadyAt).toBe(0);
    f.match.dispose();
  });
  it('adds a capped researcher resonance bonus only while the helper remains valid', () => {
    const f = fixture();
    f.travel(['p0', 'p2'], 'platform');
    f.travel(['p0', 'p2'], 'ghost');
    f.prepareCapture();
    expect(f.team('p2', { type: 'ability', targetId: 'p0' }).ok).toBe(true);
    const duration = f.snapshot().capture.rules.lockSeconds;
    f.tick(0.5);
    expect(f.snapshot().capture.progress.lock).toBeCloseTo((0.5 / duration) * 1.2, 5);
    f.match.disconnect('p2');
    const before = f.snapshot().capture.progress.lock;
    f.tick(0.5);
    expect(f.snapshot().capture.progress.lock - before).toBeCloseTo(0.5 / duration, 5);
    f.match.dispose();
  });
  for (const count of [1, 2, 3, 4])
    it(`completes cooperative resonance with ${count} aligned participants and exactly one capsule`, () => {
      const f = fixture(
        ['scout', 'technician', 'researcher', 'carrier'].slice(0, count) as CharacterRoleId[],
      );
      const ids = Array.from({ length: count }, (_, i) => `p${i}`);
      f.travel(ids, 'platform');
      f.travel(ids, 'ghost');
      f.prepareCapture();
      const c = () => f.snapshot().capture;
      for (const id of ids.slice(1))
        expect(
          f.capture(id, {
            type: 'adjust',
            frequency: c().target!.frequency,
            phase: c().target!.phase,
          }).ok,
        ).toBe(true);
      f.tick(c().rules.lockSeconds + 0.1);
      f.tick(c().rules.lockSeconds + 0.1);
      for (const symbol of c().target!.symbols)
        expect(f.capture('p0', { type: 'symbol', symbol }).ok).toBe(true);
      for (let i = 0; i < c().rules.rhythmBeats; i++) {
        f.tick(c().rules.beatSeconds);
        expect(f.capture('p0', { type: 'beat' }).ok).toBe(true);
      }
      for (const id of ids) expect(f.capture(id, { type: 'ready' }).ok).toBe(true);
      f.tick(c().rules.lockSeconds + 0.1);
      if (count > 1) expect(f.capture('p1', { type: 'seal' }).ok).toBe(false);
      expect(f.capture('p0', { type: 'seal' }).ok).toBe(true);
      expect(f.snapshot().cargo.filter((c) => c.kind === 'spirit')).toHaveLength(1);
      expect(f.snapshot().rewards).toEqual([]);
      f.match.dispose();
    });
  it('can dismiss an uncooperative capture helper, keeps frozen difficulty and seals a single shared cargo', () => {
    const f = fixture(['scout', 'technician']);
    f.travel(['p0', 'p1'], 'platform');
    f.travel(['p0', 'p1'], 'ghost');
    f.prepareCapture();
    const rules = f.snapshot().capture.rules;
    f.tick(rules.lockSeconds + 0.1);
    f.tick(rules.lockSeconds + 0.1);
    for (const symbol of f.snapshot().capture.target!.symbols)
      expect(f.capture('p0', { type: 'symbol', symbol }).ok).toBe(true);
    for (let i = 0; i < rules.rhythmBeats; i++) {
      f.tick(rules.beatSeconds);
      expect(f.capture('p0', { type: 'beat' }).ok).toBe(true);
    }
    expect(f.snapshot().capture.progress.challenge).toBe('cooperative');
    expect(f.capture('p0', { type: 'ready' }).ok).toBe(true);
    f.tick(0.5);
    expect(f.snapshot().capture.progress.lock).toBe(0);
    expect(f.team('p1', { type: 'captureSolo' }).ok).toBe(false);
    expect(f.team('p0', { type: 'captureSolo' }).ok).toBe(true);
    expect(f.snapshot().capture.rules).toEqual(rules);
    expect(f.capture('p1', { type: 'ready' }).ok).toBe(false);
    f.tick(rules.lockSeconds + 0.1);
    expect(f.capture('p0', { type: 'seal' }).ok).toBe(true);
    expect(f.capture('p0', { type: 'seal' }).ok).toBe(false);
    expect(f.snapshot().cargo.filter((c) => c.kind === 'spirit')).toHaveLength(1);
    expect(f.snapshot().rewards).toEqual([]);
    f.match.dispose();
  });
  it('generates bounded, temporary decoys/cosmetics/environment surprises without changing identity, objectives or rewards', () => {
    const f = fixture();
    const objectives = f.snapshot().objectives;
    for (const kind of ['illusion', 'appearance', 'lantern']) {
      f.tick(24);
      const surprise = f.match.cooperation.snapshot().surprises[0]!;
      expect(surprise.kind).toBe(kind);
      expect(f.match.cooperation.snapshot().surprises).toHaveLength(1);
      expect(f.match.world.snapshot().players[surprise.actorId]).toBeDefined();
      expect(f.snapshot().objectives).toEqual(objectives);
      expect(f.snapshot().rewards).toEqual([]);
    }
    f.tick(6.1);
    expect(f.match.cooperation.snapshot().surprises).toEqual([]);
    f.match.dispose();
  });
  it('keeps ping/chat/emote outside extraction consent, shares deposited cargo and returns the whole boarded crew', () => {
    const f = fixture(['scout', 'technician']);
    f.paired();
    f.travel(['p0'], 'entry');
    expect(f.act('p0', { type: 'deposit', itemId: 'bell' }).ok).toBe(true);
    f.tick(1.1);
    expect(f.act('p1', { type: 'launch', confirmedRevision: f.snapshot().revision }).ok).toBe(true);
    f.tick(2.1);
    expect(f.snapshot().phase).toBe('Extraction');
    const revision = f.snapshot().revision;
    expect(f.team('p0', { type: 'ping', kind: 'extraction' }).ok).toBe(true);
    f.tick(1.1);
    expect(f.team('p0', { type: 'chat', message: 'thanks' }).ok).toBe(true);
    f.tick(1.1);
    expect(f.team('p0', { type: 'emote', emote: 'bow' }).ok).toBe(true);
    expect(f.snapshot().revision).toBe(revision);
    f.tick(3);
    expect(f.snapshot().manifest).toMatchObject({ outcome: 'Withdrawn', returned: 2 });
    expect(f.snapshot().manifest!.cargo[0]).toMatchObject({
      custody: 'extracted',
      contributors: ['p0', 'p1'],
    });
    const rewards = f.snapshot().rewards;
    f.tick(1);
    expect(f.snapshot().rewards).toEqual(rewards);
    f.match.dispose();
  });
  it('bounds nonoperator extraction cancellation and cancels safely when the operator disconnects', () => {
    const f = fixture(['scout', 'technician']);
    const launch = () => {
      expect(f.act('p0', { type: 'launch', confirmedRevision: f.snapshot().revision }).ok).toBe(
        true,
      );
      f.tick(2.1);
      expect(f.snapshot().launch).not.toBeNull();
    };
    launch();
    expect(f.act('p1', { type: 'cancel' }).ok).toBe(true);
    f.tick(0.1);
    launch();
    expect(f.act('p1', { type: 'cancel' }).error).toBe('busy');
    f.match.disconnect('p0');
    expect(f.snapshot().launch).toBeNull();
    expect(f.snapshot().manifest).toBeNull();
    f.match.dispose();
  });
  it('prevents repeated departure disruption and gives another operator a turn after cancellation', () => {
    const f = fixture(['scout', 'technician']);
    expect(f.act('p0', { type: 'launch', confirmedRevision: f.snapshot().revision }).ok).toBe(true);
    expect(f.act('p1', { type: 'move', nodeId: 'platform' }).error).toBe('position');
    expect(f.act('p1', { type: 'task' }).error).toBe('busy');
    expect(f.act('p1', { type: 'cancel' }).ok).toBe(true);
    f.tick(2.1);
    expect(f.snapshot().launch).toBeNull();
    expect(f.act('p0', { type: 'launch', confirmedRevision: f.snapshot().revision }).ok).toBe(true);
    expect(f.act('p1', { type: 'cancel' }).error).toBe('busy');
    expect(f.act('p0', { type: 'cancel' }).ok).toBe(true);
    expect(f.act('p0', { type: 'launch', confirmedRevision: f.snapshot().revision }).error).toBe(
      'busy',
    );
    expect(f.act('p1', { type: 'launch', confirmedRevision: f.snapshot().revision }).ok).toBe(true);
    f.tick(7.2);
    expect(f.snapshot().manifest!.returned).toBe(2);
    f.match.dispose();
  });
  it('releases abandoned door obstructions and provides an open boarding window against repeated closures', () => {
    const f = fixture(['scout', 'technician']);
    const door = (open: boolean) =>
      f.match.door('p0', {
        roomId: 'coop',
        sequence: f.match.world.snapshot().tick + (open ? 10000 : 1),
        doorId: 'entry',
        expectedVersion: f.match.world.snapshot().doors.entry!.version,
        open,
      });
    f.travel(['p1'], 'platform');
    expect(door(false)).toBe(true);
    expect(f.act('p1', { type: 'move', nodeId: 'entry' }).ok).toBe(false);
    f.match.disconnect('p0');
    expect(f.match.world.snapshot().doors.entry!.open).toBe(true);
    expect(f.act('p1', { type: 'move', nodeId: 'entry' }).ok).toBe(true);
    f.tick(2.1);
    expect(f.match.reconnect('p0')).toBe(true);
    f.tick(4);
    expect(door(false)).toBe(true);
    f.tick(multiplayerTuning.cooperation.doorLeaseSeconds + 0.1);
    expect(f.match.world.snapshot().doors.entry!.open).toBe(true);
    expect(door(false)).toBe(false);
    f.tick(multiplayerTuning.cooperation.doorReopenGrace);
    expect(door(false)).toBe(true);
    f.match.dispose();
  });
  it('uses the server-selected spectator perspective for spatial replication', () => {
    const controller = new RoomController('rep', 'ABCDEFGH', 'private', 1, multiplayerTuning);
    controller.join('p0', 'Viewer');
    const base = controller.snapshot();
    const f = fixture();
    const world = f.match.world.snapshot();
    const state = {
      ...base,
      world,
      cooperation: {
        ...f.match.cooperation.snapshot(),
        members: {
          p0: { afk: false, spectating: 'p1', abilityReadyAt: 0, role: 'scout' as const },
        },
      },
    };
    const far = {
      ...world,
      players: { ...world.players, p1: { ...world.players.p1!, position: { x: 60, y: 0, z: 0 } } },
    };
    expect(Object.keys(interestedState({ ...state, world: far }, 'p0').world!.ghosts)).toHaveLength(
      1,
    );
    expect(
      Object.keys(interestedState({ ...state, cooperation: null, world: far }, 'p0').world!.ghosts),
    ).toHaveLength(0);
    controller.dispose();
    f.match.dispose();
  });
});

it('rejects forged movement, sequence jumps and cross-actor cargo or capture claims', () => {
  const f = fixture(['scout', 'carrier']);
  const world = f.match.world.snapshot(),
    p = world.players.p0!;
  const batch = {
    roomId: 'coop',
    epoch: p.epoch,
    serverTick: world.tick,
    inputs: [{ ...neutralInput(1), moveX: 1 }],
  };
  expect(f.match.input('p0', { ...batch, position: { x: 999, y: 0, z: 0 } } as typeof batch)).toBe(
    false,
  );
  expect(f.match.input('p0', { ...batch, inputs: [{ ...batch.inputs[0]!, moveX: NaN }] })).toBe(
    false,
  );
  expect(
    f.match.input('p0', { ...batch, inputs: [{ ...batch.inputs[0]!, sequence: 999999 }] }),
  ).toBe(false);
  expect(f.match.input('p0', { ...batch, epoch: p.epoch + 1 })).toBe(false);
  expect(f.match.input('p0', { ...batch, roomId: 'other' })).toBe(false);
  expect(f.match.world.snapshot().players.p0).toEqual(p);
  expect(f.capture('p0', { type: 'seal' }).ok).toBe(false);
  expect(f.snapshot().cargo.some((c) => c.kind === 'spirit')).toBe(false);
  f.travel(['p0', 'p1'], 'platform');
  expect(f.act('p0', { type: 'pickup', itemId: 'bell' }).ok).toBe(true);
  expect(f.act('p1', { type: 'drop', itemId: 'bell' }).error).toBe('custody');
  expect(f.act('p1', { type: 'deposit', itemId: 'bell' }).error).toBe('custody');
  expect(f.act('p1', { type: 'carryOffer', itemId: 'bell' }).error).toBe('custody');
  expect(f.act('p0', { type: 'launch', confirmedRevision: f.snapshot().revision }).ok).toBe(false);
  expect(f.act('p0', { type: 'settle' }).ok).toBe(false);
  expect(f.snapshot().rewards).toEqual([]);
  expect(f.snapshot().cargo.find((c) => c.id === 'bell')?.owner).toBe('p0');
  f.match.dispose();
});

it('consumes at most one movement input per server tick under repeated batches', () => {
  const f = fixture(['scout']);
  const w = f.match.world.snapshot(),
    p = w.players.p0!;
  const batch = {
    roomId: 'coop',
    epoch: p.epoch,
    serverTick: w.tick,
    inputs: Array.from({ length: 8 }, (_, i) => ({
      ...neutralInput(i + 1),
      moveX: 1,
      moveZ: 1,
      sprint: true,
    })),
  };
  expect(f.match.input('p0', batch)).toBe(true);
  for (let i = 0; i < 50; i++) expect(f.match.input('p0', batch)).toBe(false);
  f.tick(1 / 30);
  const next = f.match.world.snapshot().players.p0!;
  expect(next.acknowledgedInput).toBe(1);
  expect(
    Math.hypot(next.position.x - p.position.x, next.position.z - p.position.z),
  ).toBeLessThanOrEqual(
    (multiplayerTuning.movementSpeed * multiplayerTuning.sprintMultiplier) /
      multiplayerTuning.fixedStepHz +
      1e-8,
  );
  f.match.dispose();
});
