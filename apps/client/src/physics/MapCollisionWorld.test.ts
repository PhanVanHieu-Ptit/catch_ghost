import { beforeAll, describe, expect, it } from 'vitest';
import { stationZeroKit } from '@da-hanh/content';
import { generateMap } from '@da-hanh/game-core';
import { preloadPhysics } from './PhysicsWorld.js';
import { MapCollisionWorld } from './MapCollisionWorld.js';

beforeAll(preloadPhysics);
describe('generated map Rapier adapter', () => {
  it('sweeps a player and large cargo through every generated navigation edge', () => {
    const kit = stationZeroKit;
    for (let i = 0; i < 30; i++) {
      const map = generateMap(kit, `rapier-map-${i}`),
        world = new MapCollisionWorld(map);
      try {
        for (const edge of map.navigation.edges) {
          const a = map.navigation.nodes.find((n) => n.id === edge.from)!,
            b = map.navigation.nodes.find((n) => n.id === edge.to)!;
          expect(
            world.isRouteClear(
              a.position,
              b.position,
              kit.tuning.agentRadius,
              kit.tuning.agentHeight,
            ),
            `${i}/${edge.from}/${edge.to}`,
          ).toBe(true);
          expect(
            world.isRouteClear(
              a.position,
              b.position,
              kit.tuning.cargoWidth / 2 + kit.tuning.clearance,
              kit.tuning.agentHeight,
            ),
          ).toBe(true);
        }
        for (const spawn of [map.playerSpawn, ...map.loot, ...map.ghosts, map.extraction])
          expect(
            world.isRouteClear(
              spawn.position,
              spawn.position,
              spawn.radius,
              kit.tuning.agentHeight,
            ),
          ).toBe(true);
        const obstacle = map.colliders.find((c) => c.kind === 'obstacle')!;
        expect(world.isRouteClear(obstacle.position, obstacle.position, 0.35, 1.8)).toBe(false);
        expect(
          world.isRouteClear(
            { x: map.rooms[0]!.position.x, z: map.rooms[0]!.position.z },
            { x: 1000, z: 1000 },
            0.35,
            1.8,
          ),
        ).toBe(false);
      } finally {
        world.dispose();
        world.dispose();
      }
      expect(() => world.isRouteClear({ x: 0, z: 0 }, { x: 1, z: 1 }, 0.35, 1.8)).toThrow(
        'disposed',
      );
    }
  });
});
