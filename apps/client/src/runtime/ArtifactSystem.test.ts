import { describe, expect, it, vi } from 'vitest';
import { artifactCatalog, loadArtifactCatalog } from '@da-hanh/content';
import {
  FixedStepRunner,
  ArtifactRegistry,
  ArtifactFactory,
  ArtifactRandom,
  LootTable,
  RaritySystem,
  ArtifactBehaviorSystem,
  ArtifactCodex,
  ArtifactExtractionSystem,
  type ArtifactBehaviorWorld,
  type ArtifactExtractionWorld,
} from '@da-hanh/game-core';
import type { ArtifactBehavior, ArtifactCatalog } from '@da-hanh/shared';

function setup(
  patch: Partial<ArtifactCatalog['tuning']['extraction']> = {},
  behaviors?: readonly ArtifactBehavior[],
) {
  const first = artifactCatalog.artifacts[0]!;
  const catalog = loadArtifactCatalog({
    ...artifactCatalog,
    artifacts: [
      {
        ...first,
        behaviors: behaviors ?? first.behaviors,
        behaviorType: behaviors?.[0]?.type ?? first.behaviorType,
      },
    ],
    tuning: {
      ...artifactCatalog.tuning,
      extraction: {
        ...artifactCatalog.tuning.extraction,
        quota: 0,
        launchSeconds: 0.2,
        deadlineSeconds: 20,
        ...patch,
      },
    },
  });
  const registry = new ArtifactRegistry(catalog),
    factory = new ArtifactFactory(registry, 'mission-1'),
    item = factory.create(first.id, 'socket-1', { x: 0, y: 1, z: 0 });
  const codex = new ArtifactCodex(registry);
  let active = true,
    boarded = true,
    clear = true;
  const world: ArtifactExtractionWorld = {
    actor: () => ({
      active,
      boarded,
      position: { x: 0, y: 1, z: 0 },
      freeHands: true,
      availableLoad: 100,
    }),
    canDeposit: () => clear,
    canWithdraw: () => clear,
    custody: vi.fn(),
  };
  const extraction = new ArtifactExtractionSystem(factory, world, codex);
  const tick = (count: number) => {
    for (let i = 0; i < count; i++) extraction.step(0.1);
  };
  const carry = () => {
    item.custody = 'carried';
    item.owners = ['p1'];
  };
  const deposit = () => {
    carry();
    expect(extraction.beginDeposit('p1', item.id)).toBe(true);
    tick(6);
    expect(item.custody).toBe('escrow');
  };
  return {
    registry,
    factory,
    item,
    codex,
    extraction,
    tick,
    carry,
    deposit,
    world,
    setActive: (v: boolean) => {
      active = v;
    },
    setBoarded: (v: boolean) => {
      boarded = v;
    },
    setClear: (v: boolean) => {
      clear = v;
    },
  };
}
describe('artifact loot and factory', () => {
  const registry = new ArtifactRegistry(artifactCatalog),
    loot = new LootTable(registry);
  const context = {
    location: 'sandbox',
    area: 'any',
    anomaly: 0,
    players: 1,
    maxSize: [1, 1, 1] as const,
    maxWeight: 28,
  };
  it('replays seeded loot and filters spawn caps, dimensions, regions and disabled rarity', () => {
    const roll = () => {
      const rng = new ArtifactRandom('test');
      return Array.from({ length: 40 }, () => loot.roll(context, new Map(), rng)?.id);
    };
    expect(roll()).toEqual(roll());
    expect(
      loot.roll({ ...context, location: 'missing' }, new Map(), new ArtifactRandom('test')),
    ).toBeNull();
    expect(
      loot.roll({ ...context, maxSize: [0.01, 1, 1] }, new Map(), new ArtifactRandom('test')),
    ).toBeNull();
    expect(
      loot.roll(
        context,
        new Map(registry.all().map((a) => [a.id, a.spawnRules.maxPerMission])),
        new ArtifactRandom('test'),
      ),
    ).toBeNull();
    const disabled = new ArtifactRegistry(
      loadArtifactCatalog({
        ...artifactCatalog,
        tuning: {
          ...artifactCatalog.tuning,
          rarities: {
            ...artifactCatalog.tuning.rarities,
            Common: { spawnWeight: 0, valueMultiplier: 1 },
          },
        },
      }),
    );
    expect(
      new LootTable(disabled).roll(
        {
          ...context,
          allowedIds: registry
            .all()
            .filter((a) => a.rarity === 'Common')
            .map((a) => a.id),
        },
        new Map(),
        new ArtifactRandom('test'),
      ),
    ).toBeNull();
  });
  it('rejects duplicate/invalid spawns and keeps live instance state independent', () => {
    const { factory, item } = setup();
    const second = factory.create(item.definitionId, 'other', item.position);
    second.durability = 2;
    expect(item.durability).toBe(100);
    expect(() => factory.create(item.definitionId, 'other', item.position)).toThrow();
    expect(() => factory.create(item.definitionId, 'bad', { x: NaN, y: 0, z: 0 })).toThrow();
    factory.create(item.definitionId, 'third', item.position);
    expect(() => factory.create(item.definitionId, 'fourth', item.position)).toThrow();
  });
  it('balances integrity floor and rarity value separately from base content', () => {
    const { registry: r, item } = setup();
    const rarity = new RaritySystem(r);
    expect(rarity.value(item)).toBe(45);
    item.durability = 0;
    expect(rarity.value(item)).toBe(11);
    expect(r.require(item.definitionId).durability).toBe(100);
  });
});
describe('artifact extraction and codex', () => {
  it('discovery and escrow give no loot; only committed cargo is recorded once', () => {
    const s = setup();
    s.codex.discover(s.item);
    s.codex.discover(s.item);
    expect(s.codex.entries()[0]).toMatchObject({ discoveredMissions: 1, extractedCount: 0 });
    s.deposit();
    expect(s.codex.entries()[0]!.extractedCount).toBe(0);
    expect(s.extraction.beginLaunch('p1')).toBe(true);
    s.tick(2);
    expect(s.extraction.committed?.items).toHaveLength(1);
    expect(s.codex.entries()[0]!.extractedCount).toBe(1);
    expect(s.codex.recordExtraction(s.extraction.committed!)).toBe(false);
    s.tick(10);
    expect(s.extraction.withdraw('p1', s.item.id)).toBe(false);
    const restored = new ArtifactCodex(s.registry);
    restored.restore(JSON.parse(JSON.stringify(s.codex.save())));
    expect(restored.entries()).toEqual(s.codex.entries());
    expect(() => restored.restore({ schemaVersion: 99 })).toThrow();
    expect(restored.entries()).toEqual(s.codex.entries());
  });
  it.each(['carried', 'world'] as const)(
    'never auto-credits %s cargo during a valid early extraction',
    (custody) => {
      const s = setup({ quota: 100 });
      s.item.custody = custody;
      expect(s.extraction.beginLaunch('p1')).toBe(false);
      expect(s.extraction.beginLaunch('p1', true)).toBe(true);
      s.tick(2);
      expect(s.extraction.committed?.items).toEqual([]);
      expect(s.codex.entries()).toEqual([]);
    },
  );
  it('revalidates deposit custody/LOS and requires the full hold', () => {
    const s = setup();
    s.carry();
    s.setClear(false);
    expect(s.extraction.beginDeposit('p1', s.item.id)).toBe(false);
    s.setClear(true);
    expect(s.extraction.beginDeposit('p1', s.item.id)).toBe(true);
    s.tick(3);
    s.setClear(false);
    s.tick(3);
    expect(s.item.custody).toBe('carried');
    s.setClear(true);
    s.tick(6);
    expect(s.item.custody).toBe('carried');
    expect(s.extraction.beginDeposit('p1', s.item.id)).toBe(true);
    s.tick(6);
    expect(s.item.custody).toBe('escrow');
  });
  it('withdrawal changes the ledger, cancels launch and prevents stale confirmation', () => {
    const s = setup();
    s.deposit();
    s.extraction.beginLaunch('p1');
    expect(s.extraction.withdraw('p1', s.item.id)).toBe(true);
    s.tick(2);
    expect(s.extraction.committed).toBeNull();
    expect(s.extraction.countdown).toBeNull();
    expect(s.item.custody).toBe('world');
  });
  it.each(['outside', 'downed', 'wipe'] as const)(
    'does not commit when operator is %s at the final tick',
    (reason) => {
      const s = setup();
      s.deposit();
      s.extraction.beginLaunch('p1');
      s.tick(1);
      if (reason === 'outside') s.setBoarded(false);
      if (reason === 'downed') s.setActive(false);
      s.extraction.step(0.1, reason === 'wipe');
      expect(s.extraction.committed).toBeNull();
      expect(s.codex.entries()).toEqual([]);
    },
  );
  it('accepts commit exactly at deadline, rejects a late launch and loses escrow on deadline/wipe', () => {
    const s = setup({ deadlineSeconds: 0.8 });
    s.deposit();
    s.extraction.beginLaunch('p1');
    s.tick(2);
    expect(s.extraction.state).toBe('extracted');
    const late = setup({ deadlineSeconds: 0.7 });
    late.deposit();
    late.extraction.beginLaunch('p1');
    late.tick(2);
    expect(late.extraction.state).toBe('lost');
    expect(late.item.custody).toBe('lost');
    expect(late.codex.entries()).toEqual([]);
    const wipe = setup();
    wipe.deposit();
    wipe.extraction.step(0.1, true);
    expect(wipe.extraction.state).toBe('lost');
    expect(wipe.codex.entries()).toEqual([]);
  });
});
describe('living artifact simulation', () => {
  const timing = { interval: [0.2, 0.2] as const, chance: 1, duration: 0.1, whileCarried: false };
  const behaviors: ArtifactBehavior[] = [
    { ...timing, type: 'randomAudio', radius: 4 },
    { ...timing, type: 'selfMove', radius: 1, speed: 0.5 },
    { ...timing, type: 'weightShift', multiplier: [2, 2], whileCarried: true },
    { ...timing, type: 'light', radius: 3, intensity: 2, color: '#88aaaa' },
    { ...timing, type: 'attractSpirit', radius: 5, strength: 1 },
    { ...timing, type: 'interference', radius: 3, strength: 0.5 },
    { ...timing, type: 'illusion', radius: 1, count: 2 },
    { ...timing, type: 'teleport', radius: 1, attempts: 2 },
    { ...timing, type: 'environment', event: 'lightDim', radius: 4, strength: 0.4 },
  ];
  it.each(behaviors)('activates, expires and cleans up $type using simulation time', (behavior) => {
    const s = setup({}, [behavior]),
      world: ArtifactBehaviorWorld = { move: vi.fn(() => true), weight: vi.fn(), effect: vi.fn() };
    const system = new ArtifactBehaviorSystem(s.factory, world, 'behavior-test');
    system.step(0.1);
    expect(system.effects()).toHaveLength(0);
    system.step(0.1);
    expect(system.effects()).toHaveLength(1);
    if (behavior.type === 'weightShift') {
      expect(s.item.weight).toBe(2.4);
      expect(world.weight).toHaveBeenCalledWith(s.item, 2.4);
    }
    if (behavior.type === 'illusion') {
      expect(system.effects()[0]!.points).toHaveLength(2);
      expect(s.factory.all()).toHaveLength(1);
    }
    if (behavior.type === 'interference') {
      expect(system.interferenceAt(s.item.position)).toBe(0.5);
      expect(system.interferenceAt({ x: 50, y: 0, z: 0 })).toBe(0);
    }
    if (behavior.type === 'teleport') {
      expect(world.move).toHaveBeenCalled();
      expect(Math.hypot(s.item.position.x, s.item.position.z)).toBeLessThanOrEqual(1);
    }
    system.step(0.1);
    expect(system.effects()).toHaveLength(0);
    if (behavior.type === 'selfMove') expect(world.move).toHaveBeenCalled();
    expect(s.item.weight).toBe(1.2);
    system.dispose();
    system.dispose();
    expect(system.effects()).toEqual([]);
  });
  it('moves continuously within its radius and replays identically across render frame rates', () => {
    const run = (frames: number[]) => {
      const behavior: ArtifactBehavior = {
        type: 'selfMove',
        interval: [0.4, 0.4],
        duration: 0.3,
        chance: 1,
        whileCarried: false,
        radius: 0.9,
        speed: 0.5,
      };
      const s = setup({}, [behavior]),
        world = { move: vi.fn(() => true), weight: vi.fn(), effect: vi.fn() };
      const system = new ArtifactBehaviorSystem(s.factory, world, 'fps-stable');
      const clock = new FixedStepRunner({ fixedStepHz: 10, maxCatchupSteps: 5 }, (seconds) =>
        system.step(seconds),
      );
      for (const frame of frames) clock.advance(frame);
      expect(world.move).toHaveBeenCalled();
      expect(Math.hypot(s.item.position.x, s.item.position.z)).toBeGreaterThan(0);
      expect(Math.hypot(s.item.position.x, s.item.position.z)).toBeLessThanOrEqual(0.9);
      return {
        position: s.item.position,
        effects: system.effects(),
        steps: world.move.mock.calls.length,
      };
    };
    expect(run(Array.from({ length: 10 }, () => 0.1))).toEqual(
      run(Array.from({ length: 20 }, () => 0.05)),
    );
  });
  it('suppresses carried teleports and all escrow behavior, restoring transient mass', () => {
    const s = setup({}, [behaviors[2]!, behaviors[7]!]),
      world = { move: vi.fn(() => false), weight: vi.fn(), effect: vi.fn() };
    const system = new ArtifactBehaviorSystem(s.factory, world, 'suppressed');
    s.carry();
    system.step(0.1);
    system.step(0.1);
    expect(world.move).not.toHaveBeenCalled();
    expect(s.item.weight).toBe(2.4);
    s.item.custody = 'escrow';
    system.step(0.1);
    expect(s.item.weight).toBe(1.2);
    expect(system.effects()).toEqual([]);
    expect(system.anomalyPerSecond()).toBe(0);
    expect(() => system.step(NaN)).toThrow();
    expect(() => system.step(1)).toThrow();
  });
  it('never moves when the authoritative geometry adapter rejects a teleport', () => {
    const s = setup({}, [behaviors[7]!]),
      before = { ...s.item.position };
    const world = { move: vi.fn(() => false), weight: vi.fn(), effect: vi.fn() };
    const system = new ArtifactBehaviorSystem(s.factory, world, 'blocked');
    system.step(0.1);
    system.step(0.1);
    expect(s.item.position).toEqual(before);
    expect(system.effects()).toEqual([]);
    expect(world.move).toHaveBeenCalledTimes(2);
  });
});
