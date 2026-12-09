import { describe, expect, it } from 'vitest';
import { captureTuning, characterCatalog, ghostCatalog, missionCatalog } from '@da-hanh/content';
import { CharacterAuthority, MemoryMissionSettlement, MissionSystem } from '@da-hanh/game-core';
import type { CharacterRoleId, MissionAction } from '@da-hanh/shared';
function fixture(roles: CharacterRoleId[] = ['scout'], catalog = characterCatalog) {
  const authority = new CharacterAuthority(catalog);
  const settlement = new MemoryMissionSettlement(
    (id) => authority.player(id).snapshot().paidDiscoveries,
  );
  roles.forEach((roleId, i) => authority.player(`p${i}`).command({ type: 'selectRole', roleId }));
  const system = new MissionSystem(
    'character-mission',
    missionCatalog,
    { ghost: ghostCatalog.ghosts[0]!, capture: captureTuning, definitionId: 'research' },
    settlement,
    authority,
  );
  roles.forEach((_, i) => system.addActor(`p${i}`));
  const sequence = new Map<string, number>();
  const send = (action: MissionAction, id = 'p0') => {
    const seq = (sequence.get(id) ?? 0) + 1;
    sequence.set(id, seq);
    return system.command(id, {
      missionId: system.id,
      sequence: seq,
      expectedRevision: system.snapshot().revision,
      action,
    });
  };
  const tick = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds * 30); i++) system.step(1 / 30);
  };
  const start = () => {
    send({ type: 'prepare' });
    roles.forEach((_, i) => send({ type: 'ready' }, `p${i}`));
    send({ type: 'deploy' });
    roles.forEach((_, i) => send({ type: 'loaded' }, `p${i}`));
  };
  const move = (nodeId: string, id = 'p0') => {
    expect(send({ type: 'move', nodeId }, id).ok).toBe(true);
    tick(missionCatalog.rules.travelSeconds);
  };
  return { authority, settlement, system, send, tick, start, move };
}
describe('characters in real mission authority', () => {
  it.each(['scout', 'technician', 'researcher', 'carrier'] as const)(
    '%s can complete the baseline research contract solo and earn its own mastery once',
    (roleId) => {
      const f = fixture([roleId]);
      f.start();
      f.move('platform');
      f.move('archive');
      expect(f.send({ type: 'task' }).ok).toBe(true);
      f.tick(missionCatalog.rules.taskSeconds);
      f.move('platform');
      f.move('entry');
      expect(f.send({ type: 'launch', confirmedRevision: null }).ok).toBe(true);
      f.tick(8);
      expect(f.system.snapshot().manifest?.outcome).toBe('Success');
      expect(f.send({ type: 'settle' }).ok).toBe(true);
      const p = f.authority.player('p0').snapshot();
      expect(p.xp).toBeGreaterThanOrEqual(characterCatalog.rewards.successXp);
      expect(p.mastery[roleId]).toBe(p.xp);
      expect(p.research).toBe(5);
      expect(f.send({ type: 'settle' }).ok).toBe(true);
      expect(f.authority.player('p0').snapshot()).toEqual(p);
      expect(p.paidDiscoveries).toContain('research/archive');
    },
  );
  it('allows four duplicates; changing role clears readiness and never edits after Deploy', () => {
    const f = fixture(['carrier', 'carrier', 'carrier', 'carrier']);
    f.send({ type: 'prepare' });
    f.send({ type: 'ready' });
    expect(
      f.send({ type: 'character', action: { type: 'selectRole', roleId: 'researcher' } }).ok,
    ).toBe(true);
    expect(f.system.snapshot().actors.every((a) => !a.ready)).toBe(true);
    for (let i = 0; i < 4; i++) f.send({ type: 'ready' }, `p${i}`);
    f.send({ type: 'deploy' });
    const before = f.authority.player('p0').snapshot();
    expect(
      f.send({ type: 'character', action: { type: 'respec', roleId: 'researcher' } }).error,
    ).toBe('phase');
    expect(f.authority.player('p0').snapshot()).toEqual(before);
  });
  it('trail uses visited nodes only; invalid casts consume no cooldown and reconnect preserves cooldown', () => {
    const f = fixture();
    f.start();
    expect(f.send({ type: 'ability' }).error).toBe('notReady');
    expect(f.system.snapshot().actors[0]!.character!.readyAt).toBe(0);
    f.move('platform');
    expect(f.send({ type: 'ability' }).ok).toBe(true);
    const runtime = f.system.snapshot().actors[0]!.character!;
    expect(runtime.trail).toEqual(['platform', 'entry']);
    f.system.disconnect('p0');
    f.tick(1);
    f.system.reconnect('p0');
    expect(f.system.snapshot().actors[0]!.character!.readyAt).toBe(runtime.readyAt);
    expect(f.system.snapshot().actors[0]!.character!.trail).toEqual([]);
    expect(f.send({ type: 'ability' }).error).toBe('busy');
  });
  it('research focus and passive add once, cap at 20%, and down cancels effect without refund', () => {
    const f = fixture(['researcher']);
    f.start();
    expect(f.send({ type: 'ability' }).error).toBe('notReady');
    f.move('platform');
    f.move('archive');
    expect(f.send({ type: 'ability' }).ok).toBe(true);
    const readyAt = f.system.snapshot().actors[0]!.character!.readyAt;
    expect(f.send({ type: 'task' }).ok).toBe(true);
    expect(f.system.snapshot().channels[0]!.duration).toBeCloseTo(
      missionCatalog.rules.taskSeconds * 0.8,
    );
    f.system.down('p0');
    expect(f.system.snapshot().actors[0]!.character!.activeUntil).toBe(0);
    expect(f.system.snapshot().actors[0]!.character!.readyAt).toBe(readyAt);
    expect(f.send({ type: 'ability' }).error).toBe('actor');
  });
  it('technician refuses full battery, restores only configured power and invalid/replayed commands cannot mint a cell', () => {
    const f = fixture(['technician']);
    f.start();
    expect(f.send({ type: 'ability' }).error).toBe('notReady');
    f.move('platform');
    f.move(missionCatalog.ghostNode);
    let sequence = 20;
    const capture = (type: 'detect' | 'scan' | 'identify' | 'stabilize') => {
      const snapshot = f.system.snapshot();
      const action =
        type === 'identify'
          ? ({ type, speciesId: ghostCatalog.ghosts[0]!.id } as const)
          : ({ type } as const);
      return f.system.command('p0', {
        missionId: f.system.id,
        sequence: ++sequence,
        expectedRevision: snapshot.revision,
        action: { type: 'capture', attempt: snapshot.capture.attempt, action },
      });
    };
    expect(capture('detect').ok).toBe(true);
    expect(capture('scan').ok).toBe(true);
    f.tick(4);
    expect(capture('identify').ok).toBe(true);
    expect(capture('stabilize').ok).toBe(true);
    f.tick(3);
    const before = f.system.snapshot();
    expect(before.actors[0]!.battery).toBeLessThan(100);
    // Stabilization uses battery but may reserve capture; cancel capture first.
    f.system.command('p0', {
      missionId: f.system.id,
      sequence: ++sequence,
      expectedRevision: before.revision,
      action: { type: 'capture', attempt: before.capture.attempt, action: { type: 'cancel' } },
    });
    const current = f.system.snapshot(),
      command = {
        missionId: f.system.id,
        sequence: ++sequence,
        expectedRevision: current.revision,
        action: { type: 'ability' } as const,
      };
    expect(f.system.command('p0', command).ok).toBe(true);
    const once = f.system.snapshot();
    f.system.command('p0', command);
    expect(f.system.snapshot()).toEqual(once);
    expect(once.actors[0]!.battery).toBe(100);
  });
  it('carrier steady requires cargo and reduces only deposit, not value or capacity', () => {
    const f = fixture(['carrier']);
    f.start();
    expect(f.send({ type: 'ability' }).error).toBe('notReady');
    f.move('platform');
    f.send({ type: 'pickup', itemId: 'bell' });
    f.move('entry');
    f.send({ type: 'ability' });
    f.send({ type: 'deposit', itemId: 'bell' });
    expect(f.system.snapshot().channels[0]!.duration).toBeCloseTo(
      missionCatalog.rules.depositSeconds * 0.8,
    );
    f.tick(missionCatalog.rules.depositSeconds);
    expect(f.system.snapshot().cargo.find((c) => c.id === 'bell')).toMatchObject({
      custody: 'escrow',
      value: missionCatalog.artifacts.find((a) => a.id === 'bell')!.value,
    });
  });
  it('first discovery paid codes survive a solo save reload into a new settlement store', () => {
    const f = fixture(['researcher']);
    f.start();
    f.move('platform');
    f.move('archive');
    f.send({ type: 'task' });
    f.tick(3);
    f.move('platform');
    f.move('entry');
    f.send({ type: 'launch', confirmedRevision: null });
    f.tick(8);
    f.send({ type: 'settle' });
    const saved = f.authority.player('p0').snapshot(),
      fresh = new CharacterAuthority(characterCatalog);
    fresh.player('p0').restore(saved);
    const manifest = f.system.snapshot().manifest!,
      store = new MemoryMissionSettlement((id) => fresh.player(id).snapshot().paidDiscoveries);
    const rewards = store.settle({ ...manifest, missionId: 'next-mission' });
    expect(rewards[0]!.research).toBe(0);
  });
});

it('uses configured base battery capacity at spawn and the shared support station', () => {
  const catalog = JSON.parse(JSON.stringify(characterCatalog)) as typeof characterCatalog;
  Object.assign(catalog.roles.find((r) => r.id === 'technician')!.stats, { batteryCapacity: 50 });
  Object.assign(catalog.roles.find((r) => r.id === 'technician')!.active, { power: 10 });
  const f = fixture(['technician'], catalog);
  expect(f.system.snapshot().actors[0]!.battery).toBe(50);
  f.start();
  f.move('platform');
  f.move('supply');
  expect(f.send({ type: 'task' }).error).toBe('notReady');
  expect(f.system.snapshot().actors[0]!.battery).toBe(50);
});
