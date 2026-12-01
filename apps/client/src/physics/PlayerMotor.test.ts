import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { prototypeDefinition } from '@da-hanh/content';
import { PlayerController, type EngineInput, type EntityDefinition } from '@da-hanh/game-core';
import { PhysicsWorld, preloadPhysics } from './PhysicsWorld.js';
beforeAll(preloadPhysics);
const box = (
  id: string,
  position: [number, number, number],
  size: [number, number, number],
): EntityDefinition => ({ id, kind: 'solid', position, size, color: '#ffffff' });
function setup(extra: EntityDefinition[] = []) {
  const config = {
    ...prototypeDefinition,
    entities: [
      { ...prototypeDefinition.entities[0]!, position: [0, 0.9, 2] as const },
      box('floor', [0, -0.15, 0], [20, 0.3, 20]),
      ...extra,
    ],
  };
  const physics = new PhysicsWorld(config);
  const player = new PlayerController(config.controller, config.gravity);
  const input: EngineInput = { moveX: 0, moveZ: 0, yaw: 0, pitch: 0, interact: false };
  const position = { x: 0, y: 0, z: 0 };
  const tick = (n = 1) => {
    for (let i = 0; i < n; i++) {
      physics.readPosition('player', position);
      const x = position.x,
        z = position.z;
      physics.movePlayer(player.prepare(1 / 30, input, physics));
      physics.step(1 / 30);
      physics.readPosition('player', position);
      player.resolve(physics, Math.hypot(position.x - x, position.z - z));
    }
  };
  tick(15);
  return { physics, player, input, position, tick };
}
describe('real Rapier player motor', () => {
  it('jumps, hits a ceiling and lands without hovering or double jumping', () => {
    const { physics, player, input, tick, position } = setup([
      box('ceiling', [0, 2.3, 2], [3, 0.2, 3]),
    ]);
    try {
      expect(player.grounded).toBe(true);
      input.jump = true;
      tick();
      expect(player.state).toBe('Jumping');
      let maxY = 0;
      for (let i = 0; i < 60; i++) {
        tick();
        maxY = Math.max(maxY, position.y);
      }
      expect(maxY).toBeLessThan(1.36);
      expect(maxY).toBeGreaterThan(1);
      expect(player.grounded).toBe(true);
      expect(position.y).toBeGreaterThan(0.845);
      expect(position.y).toBeLessThan(0.885);
      expect(player.verticalSpeed).toBe(0);
    } finally {
      physics.dispose();
    }
  });
  it('crouches under a low beam, refuses standing inside it, and stands after leaving', () => {
    const { physics, player, input, tick, position } = setup([
      box('beam', [0, 1.6, 0], [2, 0.7, 1]),
    ]);
    try {
      input.moveZ = -1;
      input.crouch = true;
      tick(35);
      expect(position.z).toBeLessThan(0.3);
      input.moveZ = 0;
      input.crouch = false;
      tick();
      expect(player.crouched).toBe(true);
      input.moveZ = -1;
      tick(35);
      input.moveZ = 0;
      tick();
      expect(position.z).toBeLessThan(-1);
      expect(player.crouched).toBe(false);
      expect(position.y).toBeGreaterThan(0.845);
      expect(position.y).toBeLessThan(0.885);
    } finally {
      physics.dispose();
    }
  });
  it('climbs low stairs, blocks high steps and snaps down a short step', () => {
    const { physics, input, position, player, tick } = setup([
      box('step', [0, 0.1, 0], [3, 0.2, 2]),
      box('high-step', [0, 0.4, -1.7], [3, 0.8, 1]),
    ]);
    try {
      input.moveZ = -1;
      tick(20);
      expect(position.y).toBeGreaterThan(1);
      expect(player.grounded).toBe(true);
      tick(50);
      expect(position.z).toBeGreaterThan(-1);
      input.moveZ = 1;
      tick(40);
      expect(position.y).toBeGreaterThan(0.845);
      expect(position.y).toBeLessThan(0.885);
      expect(player.grounded).toBe(true);
    } finally {
      physics.dispose();
    }
  });
  it.each([20, 65])('handles a %s degree slope with configured climb limits', (angle) => {
    const { physics, input, position, tick } = setup();
    try {
      const radians = (angle * Math.PI) / 180;
      const body = physics.world.createRigidBody(
        RAPIER.RigidBodyDesc.fixed()
          .setTranslation(0, 0.55, -1)
          .setRotation({ x: Math.sin(radians / 2), y: 0, z: 0, w: Math.cos(radians / 2) }),
      );
      physics.world.createCollider(RAPIER.ColliderDesc.cuboid(2, 0.1, 2), body);
      physics.step(1 / 30);
      input.moveZ = -1;
      let highest = 0;
      for (let i = 0; i < 60; i++) {
        tick();
        highest = Math.max(highest, position.y);
      }
      if (angle === 20) expect(highest).toBeGreaterThan(1.5);
      else expect(position.z).toBeGreaterThan(-1);
    } finally {
      physics.dispose();
    }
  });
  it('clips a camera volume against walls and corners while excluding the player', () => {
    const { physics } = setup([box('wall', [0, 1.2, 4], [4, 3, 0.3])]);
    try {
      const output = { x: 0, y: 0, z: 0 };
      physics.clipCamera({ x: 0, y: 1.5, z: 2 }, { x: 0, y: 1.5, z: 5 }, output);
      expect(output.z).toBeLessThan(3.71);
      expect(output.z).toBeGreaterThan(3.5);
      physics.clipCamera({ x: 0, y: 1.5, z: 2 }, { x: 0, y: 1.5, z: 1 }, output);
      expect(output.z).toBe(1);
      physics.clipCamera({ x: 2.08, y: 1.5, z: 2 }, { x: 2.08, y: 1.5, z: 5 }, output);
      expect(output.z).toBeLessThan(4);
    } finally {
      physics.dispose();
    }
  });
});
