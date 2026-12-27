import { afterEach, describe, expect, it } from 'vitest';
import { ghostCatalog, liteConfig } from '@da-hanh/content';
import type { LiteConfig, LiteKit, LiteWorld } from '@da-hanh/shared';
import {
  LiteRun,
  type LiteEvents,
  type LiteFrame,
  createLiteLayout,
  liteSegmentBlocked,
  findNavigationPath,
} from '@da-hanh/game-core';

const sessions: LiteRun[] = [];
afterEach(() => {
  for (const run of sessions) run.dispose();
  sessions.length = 0;
});
function setup(overrides: Partial<LiteConfig> = {}, kit: LiteKit = 'carrier') {
  const config: LiteConfig = { ...liteConfig, ...overrides };
  let visible = true,
    canPlace = true,
    canDoor = true;
  const removed: string[] = [];
  const world: LiteWorld = {
    // Spawn rays have a distant entry actor. All test reach/attack queries are local.
    lineOfSight: (a, b) => Math.hypot(a.x - b.x, a.z - b.z) < 10 && visible,
    segmentClear: (a, b) => !liteSegmentBlocked(config, a, b, config.enemy.radius),
    removeLoot: (id) => removed.push(id),
    placeLoot: () => canPlace,
    door: () => canDoor,
  };
  const run = new LiteRun(config, 'contract-13', kit, 'run-1', world, ghostCatalog);
  sessions.push(run);
  run.start();
  let frame: LiteFrame = {
    position: { ...run.position },
    eyeY: 1.45,
    yaw: 0,
    crouched: false,
    running: false,
    footstep: false,
    target: null,
  };
  const tick = (seconds: number, patch: Partial<LiteFrame> = {}) => {
    frame = { ...frame, ...patch };
    for (let i = 0; i < Math.round(seconds * 30); i++) run.step(1 / 30, frame);
  };
  const collect = (index: number) => {
    const item = run.layout.loot[index]!;
    tick(1 / 30, {
      position: { ...item.position, y: 0.85, z: item.position.z + 1 },
      target: item.id,
    });
    run.interact();
    tick(config.pickupSeconds + 0.1);
    return item;
  };
  const exit = () =>
    tick(1 / 30, {
      position: { x: config.map.exit[0], y: 0.85, z: config.map.exit[2] - 1 },
      target: 'exit',
    });
  return {
    run,
    tick,
    collect,
    exit,
    removed,
    visible: (value: boolean) => {
      visible = value;
    },
    canPlace: (value: boolean) => {
      canPlace = value;
    },
    canDoor: (value: boolean) => {
      canDoor = value;
    },
  };
}
describe('Lite authority and complete run', () => {
  it('reveals detached item facts only for a reachable visible pickup, then clears them after custody changes', () => {
    const s = setup();
    const item = s.run.layout.loot[0]!;
    s.tick(1 / 30, {
      position: { ...item.position, y: 0.85, z: item.position.z + 1 },
      target: item.id,
    });
    const facts = s.run.snapshot().prompt?.item;
    expect(facts).toEqual({
      definitionId: item.definitionId,
      value: item.value,
      weight: item.weight,
      behavior: item.behavior,
    });
    Object.assign(facts!, { value: 999 });
    expect(s.run.snapshot().prompt?.item?.value).toBe(item.value);
    s.visible(false);
    expect(s.run.snapshot().prompt).toBeNull();
    s.visible(true);
    s.tick(1 / 30, { position: { x: item.position.x + 5, y: 0.85, z: item.position.z } });
    expect(s.run.snapshot().prompt).toBeNull();
    s.collect(0);
    expect(s.run.snapshot().prompt?.item).toBeUndefined();
  });
  it('emits ordered detached notices and one terminal receipt; preserves snapshot compatibility', () => {
    const s = setup();
    const notices: LiteEvents['notice'][] = [];
    const results: LiteEvents['finished'][] = [];
    s.run.events.on('notice', (event) => {
      notices.push(event);
    });
    s.run.events.on('finished', (result) => {
      results.push(result);
    });
    s.run.toggleLight();
    s.run.toggleLight();
    expect(notices.map((event) => event.notice)).toEqual(['lightOff', 'lightOn']);
    expect(notices[1]!.sequence).toBe(notices[0]!.sequence + 1);
    expect(notices[0]!.runId).toBe('run-1');
    expect(Object.isFrozen(notices[0])).toBe(true);
    expect(s.run.snapshot().eventId).toBe(notices[1]!.sequence);
    s.run.abandon();
    s.run.abandon();
    expect(results).toEqual([s.run.result]);
    expect(Object.isFrozen(results[0])).toBe(true);
    s.run.dispose();
    s.run.toggleLight();
    expect(notices).toHaveLength(2);
  });
  it('collects distinct cargo, extracts Success once, and freezes the detached receipt', () => {
    const s = setup();
    s.collect(0);
    s.collect(1);
    s.collect(2);
    expect(s.run.value).toBeGreaterThanOrEqual(liteConfig.quota);
    expect(new Set(s.removed).size).toBe(3);
    s.exit();
    s.run.interact();
    expect(s.run.phase).toBe('Extracting');
    s.tick(4.1);
    const result = s.run.result!;
    expect(result.outcome).toBe('Success');
    expect(result.items).toHaveLength(3);
    expect(s.run.layout.loot.filter((i) => i.custody === 'extracted')).toHaveLength(3);
    s.run.interact();
    s.run.damage(100, 'late');
    s.run.abandon();
    s.tick(3);
    expect(s.run.result).toBe(result);
    expect(Object.isFrozen(result.items)).toBe(true);
  });
  it('requires explicit early confirmation and only returns the bag, not all world loot', () => {
    const s = setup();
    const item = s.collect(0);
    s.exit();
    s.run.interact();
    expect(s.run.phase).toBe('Exploring');
    expect(s.run.earlyConfirmation).toBe(true);
    s.run.confirmEarly(false);
    expect(s.run.earlyConfirmation).toBe(false);
    s.run.interact();
    s.run.confirmEarly(true);
    s.tick(4.1);
    expect(s.run.result?.outcome).toBe('Withdrawn');
    expect(s.run.result?.value).toBe(item.value);
    expect(s.run.result?.items.map((i) => i.id)).toEqual([item.id]);
  });
  it('revalidates LOS, aim and movement during pickup, rejecting duplicate and remote collection', () => {
    const s = setup(),
      item = s.run.layout.loot[0]!;
    s.tick(1 / 30, { target: item.id });
    s.run.interact();
    s.tick(1);
    expect(item.custody).toBe('world');
    s.tick(1 / 30, {
      position: { ...item.position, y: 0.85, z: item.position.z + 1 },
      target: item.id,
    });
    s.run.interact();
    s.visible(false);
    s.tick(1);
    expect(item.custody).toBe('world');
    s.visible(true);
    s.run.interact();
    s.tick(1 / 30, { target: null });
    s.tick(1);
    expect(item.custody).toBe('world');
    s.collect(0);
    s.run.interact();
    s.tick(1);
    expect(s.removed).toEqual([item.id]);
  });
  it('enforces slots and weight, and a blocked drop preserves bag custody', () => {
    const s = setup({
      kits: { ...liteConfig.kits, carrier: { slots: 1, maxWeight: 1.3, noiseMultiplier: 1 } },
    });
    const item = s.collect(0);
    s.collect(1);
    expect(s.run.bag).toHaveLength(1);
    expect(s.run.notice).toBe('bagFull');
    s.canPlace(false);
    expect(s.run.drop(item.id)).toBe(false);
    expect(item.custody).toBe('bag');
    s.canPlace(true);
    expect(s.run.drop(item.id)).toBe(true);
    expect(item.custody).toBe('world');
    s.collect(1);
    expect(s.run.bag.length).toBeLessThanOrEqual(1);
    const heavy = s.run.layout.loot.find((i) => i.weight > 1.3)!;
    s.tick(1 / 30, {
      position: { ...heavy.position, y: 0.85, z: heavy.position.z + 1 },
      target: heavy.id,
    });
    expect(s.run.prompt()?.disabled).toBe('overweight');
  });
  it('cancels extraction on movement and damage; lethal damage/deadline take priority over a commit', () => {
    const s = setup();
    s.exit();
    s.run.interact();
    s.run.confirmEarly(true);
    s.tick(1);
    s.tick(1 / 30, { position: { x: 0, y: 0.85, z: 5.2 } });
    expect(s.run.phase).toBe('Exploring');
    s.exit();
    s.run.interact();
    s.run.confirmEarly(true);
    s.run.damage(25, 'one');
    expect(s.run.phase).toBe('Exploring');
    s.run.damage(25, 'one');
    expect(s.run.health).toBe(75);
    s.tick(1.6);
    s.run.damage(100, 'two');
    expect(s.run.result?.outcome).toBe('Dead');
    expect(s.run.result?.value).toBe(0);
    const timed = setup({ deadlineSeconds: 4, extractionSeconds: 4 });
    timed.exit();
    timed.run.interact();
    timed.run.confirmEarly(true);
    timed.tick(4);
    expect(timed.run.result?.outcome).toBe('Timeout');
  });
  it('only hides when not seen, blocks collection/drop while hiding, and forces an exit after the finite lease', () => {
    const s = setup(),
      h = liteConfig.map.hiding[0]!;
    const g = s.run.ghosts.ghosts.get('lite-spirit')!;
    s.tick(1 / 30, {
      position: { x: h.position[0], y: 0.85, z: h.position[2] + 0.5 },
      target: h.id,
    });
    g.position = { x: h.position[0], z: h.position[2] - 2 };
    g.heading = 0;
    g.state = 'Chase';
    expect(s.run.prompt()?.disabled).toBe('seen');
    s.run.interact();
    expect(s.run.hidden).toBe(false);
    s.visible(false);
    s.tick(1 / 30); // Marker is occluded too: cannot interact through architecture.
    expect(s.run.prompt()).toBeNull();
    s.visible(true);
    g.state = 'Dormant';
    s.run.interact();
    expect(s.run.hidden).toBe(true);
    expect(s.run.drop('loot.0')).toBe(false);
    s.run.damage(100, 'hidden');
    expect(s.run.health).toBe(100);
    s.tick(liteConfig.hideSeconds + 0.1);
    expect(s.run.hidden).toBe(false);
  });
  it('drains only the active flashlight, never blocks extraction on an empty battery, and stops after disposal', () => {
    const s = setup({ batteryDrain: 100 });
    s.run.toggleLight();
    s.tick(0.5);
    expect(s.run.battery).toBe(100);
    s.run.toggleLight();
    s.tick(1.1);
    expect(s.run.battery).toBe(0);
    expect(s.run.flashlight).toBe(false);
    s.exit();
    s.run.interact();
    s.run.confirmEarly(true);
    s.tick(4.1);
    expect(s.run.result?.outcome).toBe('Withdrawn');
    const next = setup();
    next.run.dispose();
    const time = next.run.time;
    next.tick(1);
    expect(next.run.time).toBe(time);
    expect(next.run.start()).toBe(false);
  });
  it('uses light-adjusted vision for hiding eligibility, matching the AI sight range', () => {
    const s = setup(),
      h = liteConfig.map.hiding[0]!,
      g = s.run.ghosts.ghosts.get('lite-spirit')!;
    s.tick(1 / 30, {
      position: { x: h.position[0], y: 0.85, z: h.position[2] + 0.5 },
      target: h.id,
    });
    g.position = { x: h.position[0], z: h.position[2] - 5.5 };
    g.heading = 0;
    g.state = 'Chase';
    expect(s.run.prompt()?.disabled).toBe('seen');
    s.run.toggleLight();
    expect(s.run.prompt()?.disabled).toBeNull();
    s.run.interact();
    expect(s.run.hidden).toBe(true);
  });
  it('rejects an enemy-free start instead of silently disabling the threat', () => {
    const run = new LiteRun(
      liteConfig,
      'unsafe',
      'carrier',
      'unsafe',
      {
        lineOfSight: () => true,
        segmentClear: () => true,
        removeLoot: () => {},
        placeLoot: () => true,
        door: () => true,
      },
      ghostCatalog,
    );
    sessions.push(run);
    expect(() => run.start()).toThrow('No safe Lite enemy spawn');
    expect(run.phase).toBe('Preparing');
  });
  it('can abandon before the renderer is ready, without starting the clock or spawning an enemy', () => {
    const run = new LiteRun(
      liteConfig,
      'loading',
      'carrier',
      'loading-1',
      {
        lineOfSight: () => true,
        segmentClear: () => true,
        removeLoot: () => {},
        placeLoot: () => true,
        door: () => true,
      },
      ghostCatalog,
    );
    sessions.push(run);
    run.abandon();
    expect(run.result?.outcome).toBe('Abandoned');
    expect(run.result?.value).toBe(0);
    expect(run.time).toBe(0);
    expect(run.ghosts.ghosts.size).toBe(0);
    expect(run.start()).toBe(false);
  });
  it('drives warning, pursuit, attack and health loss through the existing GhostSystem', () => {
    const s = setup({ enemy: { ...liteConfig.enemy, wakeSeconds: 0.1 } }),
      g = s.run.ghosts.ghosts.get('lite-spirit')!;
    const actor = { x: g.position.x, y: 0.85, z: g.position.z + 1.2 };
    s.tick(1.2, { position: actor });
    expect(['Idle', 'Alert', 'Chase', 'Interact']).toContain(g.state);
    s.tick(3);
    expect(s.run.health).toBeLessThan(100);
    const before = s.run.health;
    s.visible(false);
    s.tick(1.6);
    expect(s.run.health).toBe(before);
    s.tick(7);
    expect(g.state).not.toBe('Chase');
  });
});
describe('seeded Lite layout and traversal', () => {
  it('reproduces contents/doors/spawn order and varies them across seeds without moving architecture', () => {
    const a = createLiteLayout(liteConfig, 'a');
    expect(createLiteLayout(liteConfig, 'a')).toEqual(a);
    expect(createLiteLayout(liteConfig, 'b').loot).not.toEqual(a.loot);
    expect(a.loot).toHaveLength(6);
    expect(a.loot[0]?.definitionId).toBe('chuong_lech');
    for (const id of liteConfig.artifacts.map((a) => a.definitionId))
      expect(a.loot.filter((i) => i.definitionId === id)).toHaveLength(2);
    expect(a.graph.nodes.length).toBeLessThan(200);
  });
  it('connects every loot socket, hiding marker and ghost spawn to entry through authored aisles', () => {
    const { graph } = createLiteLayout(liteConfig, 'routes');
    const nearest = (p: { x: number; z: number }) =>
      [...graph.nodes]
        .filter((n) => !liteSegmentBlocked(liteConfig, n.position, p, liteConfig.enemy.radius))
        .sort(
          (a, b) =>
            Math.hypot(a.position.x - p.x, a.position.z - p.z) -
            Math.hypot(b.position.x - p.x, b.position.z - p.z),
        )[0]!;
    const entry = nearest({ x: 0, z: 4 });
    for (const p of [
      ...liteConfig.map.lootSockets,
      ...liteConfig.map.hiding.map((h) => h.position),
    ]) {
      const node = nearest({ x: p[0], z: p[2] });
      expect(node).toBeDefined();
      expect(findNavigationPath(graph, entry.id, node.id)).not.toBeNull();
    }
    for (const node of graph.nodes.filter((n) => n.id.startsWith('spawn.')))
      expect(findNavigationPath(graph, entry.id, node.id)).not.toBeNull();
  });
});
