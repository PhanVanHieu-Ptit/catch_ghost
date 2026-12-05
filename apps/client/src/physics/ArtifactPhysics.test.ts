import { describe, expect, it } from 'vitest';
import { prototypeDefinition } from '@da-hanh/content';
import { PhysicsObjectSystem } from '@da-hanh/game-core';
import { PhysicsWorld, preloadPhysics } from './PhysicsWorld.js';

describe('living artifact physics authority', () => {
  it('updates dynamic mass and carry load together without changing base tuning', async () => {
    await preloadPhysics();
    const physics = new PhysicsWorld(prototypeDefinition);
    const system = new PhysicsObjectSystem(
      prototypeDefinition.objects,
      physics,
      prototypeDefinition.reach,
    );
    const d = prototypeDefinition.entities.find((e) => e.id === 'pickup')!.cargo!;
    try {
      system.register('pickup', d, { x: 0, y: 0.9, z: 0.7 });
      system.actors.set('p1', {
        id: 'p1',
        position: { x: 0, y: 1, z: 2 },
        yaw: 0,
        pitch: 0,
        eyeOffset: 0.55,
        baseLoad: 0,
        hardLoad: 28,
        active: true,
      });
      const item = system.objects.get('pickup')!;
      item.owners.add('p1');
      item.state = 'carried';
      item.weight = 6;
      physics.setArtifactWeight('pickup', 6);
      expect(system.load('p1')).toBe(6);
      expect(d.weight).toBe(3);
      const ray = physics.world.castRay(
        {
          origin: { x: 0, y: 1, z: 2 },
          dir: { x: 0, y: 0, z: -1 },
          pointAt: (t: number) => ({ x: 0, y: 1, z: 2 - t }),
        },
        2,
        true,
      );
      expect(ray?.collider.parent()?.mass()).toBeCloseTo(6);
    } finally {
      system.dispose();
      physics.dispose();
    }
  });
  it('rejects movement through walls/unsupported floor and restores a removed body only once', async () => {
    await preloadPhysics();
    const physics = new PhysicsWorld(prototypeDefinition);
    try {
      expect(physics.moveArtifact('pickup', { x: 10, y: 0.9, z: 0.7 })).toBe(false);
      expect(physics.moveArtifact('pickup', { x: 0, y: 0.9, z: -3 })).toBe(false);
      expect(physics.moveArtifact('pickup', { x: 0.7, y: 0.9, z: 0.7 })).toBe(false);
      const definition = prototypeDefinition.entities.find((e) => e.id === 'pickup')!;
      const count = physics.colliderCount;
      physics.remove('pickup');
      expect(physics.restoreArtifact(definition, { x: 2, y: 1, z: -5 })).toBe(true);
      expect(physics.restoreArtifact(definition, { x: 2, y: 1, z: -5 })).toBe(false);
      expect(physics.colliderCount).toBe(count);
    } finally {
      physics.dispose();
    }
  });
});
