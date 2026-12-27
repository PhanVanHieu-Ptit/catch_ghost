import { beforeAll, it, expect } from 'vitest';
import { mini2dConfig } from '@da-hanh/content';
import { MiniGeometry } from '@da-hanh/game-core';
import { preloadPhysics } from './PhysicsWorld.js';
import { MiniCollisionWorld } from './MiniCollisionWorld.js';
beforeAll(async () => {
  await preloadPhysics();
});
it('uses actual Rapier walls for motion and LOS and releases its world idempotently', () => {
  const world = new MiniCollisionWorld(mini2dConfig);
  expect(world.fits(mini2dConfig.map.spawn, 16)).toBe(true);
  expect(world.clearLine({ x: 620, y: 410 }, { x: 800, y: 410 })).toBe(false);
  const stopped = world.move({ x: 800, y: 410 }, { x: -400, y: 0 }, 16);
  expect(stopped.x).toBeGreaterThanOrEqual(716);
  const moved = world.move({ x: 800, y: 575 }, { x: 20, y: 0 }, 16);
  expect(moved.x).toBeCloseTo(820);
  world.dispose();
  world.dispose();
  expect(world.fits({ x: 800, y: 575 }, 16)).toBe(false);
});
it('can traverse every navigation segment from the porch to every relic with the renderer-independent world', () => {
  const world = new MiniCollisionWorld(mini2dConfig),
    nav = new MiniGeometry(mini2dConfig);
  for (const relic of mini2dConfig.relics) {
    let current = { ...mini2dConfig.map.spawn };
    const route = nav.route(current, relic.position);
    expect(route.length).toBeGreaterThan(0);
    for (const target of route) {
      const next = world.move(current, { x: target.x - current.x, y: target.y - current.y }, 16);
      expect(
        Math.hypot(next.x - target.x, next.y - target.y),
        JSON.stringify({ current, target, next }),
      ).toBeLessThan(0.2);
      current = next;
    }
  }
  world.dispose();
});
