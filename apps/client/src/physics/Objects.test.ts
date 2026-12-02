import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { prototypeDefinition } from '@da-hanh/content';
import {
  PrototypeSimulation,
  type EngineInput,
  type PrototypeDefinition,
  type PrototypeEvent,
  type ObjectPose,
} from '@da-hanh/game-core';
import { PhysicsWorld, preloadPhysics } from './PhysicsWorld.js';

beforeAll(preloadPhysics);
function setup(player: readonly [number, number, number] = [0, 0.9, 2.4]) {
  const config: PrototypeDefinition = {
    ...prototypeDefinition,
    entities: prototypeDefinition.entities.map((e) =>
      e.id === 'player' ? { ...e, position: player } : e,
    ),
  };
  const physics = new PhysicsWorld(config);
  const events: PrototypeEvent[] = [];
  const sim = new PrototypeSimulation(config, physics, (e) => events.push(e));
  const input: EngineInput = { moveX: 0, moveZ: 0, yaw: 0, pitch: 0, interact: false };
  const tick = (n = 1) => {
    for (let i = 0; i < n; i++) sim.step(1 / 30, input);
  };
  tick(2);
  const body = (weight: number) => {
    let result: RAPIER.RigidBody | undefined;
    physics.world.forEachRigidBody((b) => {
      if (b.isDynamic() && Math.abs(b.mass() - weight) < 0.01) result = b;
    });
    if (!result) throw new Error('Missing cargo body');
    return result;
  };
  return {
    physics,
    sim,
    input,
    tick,
    events,
    body,
    dispose: () => {
      sim.dispose();
      physics.dispose();
    },
  };
}
describe('physical objects and shared custody with real Rapier', () => {
  it('keeps a single collider while carrying, rotates, drops and releases the load', () => {
    const f = setup();
    try {
      const count = f.physics.colliderCount;
      f.input.interact = true;
      f.tick();
      f.tick(25);
      expect(f.sim.objects.held('player')?.id).toBe('pickup');
      expect(f.physics.colliderCount).toBe(count);
      expect(f.sim.controller.activity.loadKg).toBe(3);
      f.input.rotate = true;
      f.tick();
      f.tick(20);
      expect(Math.abs(f.sim.registry.require('pickup').rotation.y)).toBeGreaterThan(0.03);
      f.input.drop = true;
      f.tick();
      f.tick(30);
      expect(f.sim.objects.held('player')).toBeUndefined();
      expect(f.sim.controller.activity.loadKg).toBe(0);
      expect(f.physics.colliderCount).toBe(count);
      expect(f.sim.objects.objects.get('pickup')!.pose.position.y).toBeLessThan(1);
    } finally {
      f.dispose();
    }
  });
  it('arbitrates two pickups atomically, rejects stale targets and clears destroyed held targets', () => {
    const f = setup();
    try {
      f.sim.objects.actors.set('other', { ...f.sim.carrier, id: 'other' });
      const prompt = f.sim.interaction.prompt!;
      expect(f.sim.interaction.commit('player', prompt)).toBe(true);
      expect(f.sim.interaction.commit('other', prompt)).toBe(false);
      expect([...f.sim.objects.objects.get('pickup')!.owners]).toEqual(['player']);
      expect(f.events.filter((e) => e === 'pickup')).toHaveLength(1);
      expect(f.sim.destroyEntity('pickup')).toBe(true);
      expect(f.sim.destroyEntity('pickup')).toBe(false);
      expect(f.sim.interaction.commit('other', prompt)).toBe(false);
      f.tick();
      expect(f.sim.objects.held('player')).toBeUndefined();
      expect(f.sim.interaction.target).not.toBe('pickup');
      f.physics.remove('heavy-case');
      f.tick();
      expect(f.sim.registry.require('heavy-case').active).toBe(false);
      expect(f.sim.objects.objects.has('heavy-case')).toBe(false);
    } finally {
      f.dispose();
    }
  });
  it('requires a partner, splits the complete mass and lowers on disconnect or excess separation', () => {
    const f = setup([2.5, 0.9, 5.65]);
    try {
      const system = f.sim.objects;
      expect(system.pickupReason('player', 'pair-frame')).toBe('partner');
      expect(system.pickup('player', 'pair-frame')).toBe(false);
      system.actors.set('other', {
        ...f.sim.carrier,
        id: 'other',
        position: { x: 2, y: 0.9, z: 5.65 },
      });
      expect(system.pickup('player', 'pair-frame')).toBe(true);
      f.tick(10);
      const object = system.objects.get('pair-frame')!;
      expect(object.state).toBe('waiting');
      expect(object.pose.position.y).toBeLessThan(0.5);
      expect(system.pickup('other', 'pair-frame')).toBe(true);
      f.tick(20);
      expect(object.state).toBe('carried');
      expect(system.load('player') + system.load('other')).toBe(40);
      expect(object.pose.position.y).toBeGreaterThan(0.8);
      system.disconnect('other');
      expect(object.state).toBe('world');
      expect(object.owners.size).toBe(0);
      expect(system.held('player')).toBeUndefined();
      expect(system.actors.has('other')).toBe(false);
      // A newly joined pair also releases when their authoritative positions diverge.
      system.actors.set('other', {
        ...f.sim.carrier,
        id: 'other',
        position: { x: 2, y: 0.9, z: 5.65 },
      });
      expect(system.pickup('player', 'pair-frame')).toBe(true);
      expect(system.pickup('other', 'pair-frame')).toBe(true);
      Object.assign(system.actors.get('other')!.position, { x: -2 });
      system.step(1 / 30);
      expect(object.owners.size).toBe(0);
      expect(f.physics.colliderCount).toBe(prototypeDefinition.entities.length - 1);
    } finally {
      f.dispose();
    }
  });
  it('rejects overload and remote pickups; heavy carry reduces speed and consumes stamina', () => {
    const f = setup([-2.1, 0.9, 3.9]);
    try {
      const system = f.sim.objects;
      expect(system.pickup('player', 'pickup')).toBe(false);
      f.sim.carrier.baseLoad = 10;
      expect(system.pickupReason('player', 'heavy-case')).toBe('overweight');
      f.sim.carrier.baseLoad = 0;
      expect(system.pickup('player', 'heavy-case')).toBe(true);
      f.input.moveZ = -0.1;
      f.input.sprint = true;
      f.input.jump = true;
      f.tick(10);
      expect(f.sim.controller.running).toBe(false);
      expect(f.sim.controller.activity.twoHanded).toBe(true);
      expect(f.sim.controller.stamina).toBeLessThan(100);
      expect(f.sim.player.position.z).toBeGreaterThan(3.65);
      expect(f.sim.controller.grounded).toBe(true);
      system.drop('player');
      f.input.moveZ = 0;
      f.tick(100);
      expect(f.sim.controller.stamina).toBe(100);
    } finally {
      f.dispose();
    }
  });
  it('sweeps carried volumes against walls and releases instead of accumulating force', () => {
    const f = setup();
    try {
      expect(f.sim.objects.pickup('player', 'pickup')).toBe(true);
      const body = f.body(3);
      for (let i = 0; i < 90; i++) {
        f.physics.driveObject('pickup', { x: 8, y: 1.3, z: 0.7 }, 0, 1 / 30);
        f.physics.step(1 / 30);
        expect(body.translation().x).toBeLessThan(3.8);
        expect(Math.hypot(body.linvel().x, body.linvel().y, body.linvel().z)).toBeLessThanOrEqual(
          4.01,
        );
      }
      expect(body.translation().x).toBeGreaterThan(3);
      // A target beyond the wall makes the domain drop the stretched constraint.
      Object.assign(f.sim.player.position, { x: 7, y: 0.9, z: 0.7 });
      f.sim.objects.step(1 / 30);
      expect(f.sim.objects.held('player')).toBeUndefined();
    } finally {
      f.dispose();
    }
  });
  it('releases a carry constraint after sustained wall blockage', () => {
    const f = setup();
    try {
      expect(f.sim.objects.pickup('player', 'pickup')).toBe(true);
      f.body(3).setTranslation({ x: 3.4, y: 1.2, z: 0.7 }, true);
      f.physics.world.propagateModifiedBodyPositionsToColliders();
      Object.assign(f.sim.player.position, { x: 3.2, y: 0.9, z: 0.7 });
      f.sim.carrier.yaw = -Math.PI / 2;
      for (let i = 0; i < 90; i++) {
        f.sim.objects.step(1 / 30);
        f.physics.step(1 / 30);
      }
      expect(f.sim.objects.held('player')).toBeUndefined();
      expect(f.body(3).translation().x).toBeLessThan(3.8);
      expect(f.events).toContain('drop');
    } finally {
      f.dispose();
    }
  });
  it('only places on supported clear surfaces, preserving the same body and ownership on rejection', () => {
    const f = setup();
    try {
      f.sim.objects.pickup('player', 'pickup');
      f.tick(30);
      expect(f.sim.objects.place('player', 2.2)).toBe(false);
      expect(f.sim.objects.held('player')?.id).toBe('pickup');
      f.sim.carrier.pitch = -0.67;
      const preview = f.sim.objects.preview('player', 2.2);
      expect(preview?.valid).toBe(true);
      expect(f.sim.objects.place('player', 2.2)).toBe(true);
      expect(f.sim.objects.held('player')).toBeUndefined();
      expect(f.physics.colliderCount).toBe(prototypeDefinition.entities.length - 1);
      const bad: ObjectPose = {
        position: { x: 4, y: 1.2, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      };
      expect(f.physics.placeObject('pickup', bad)).toBe(false);
    } finally {
      f.dispose();
    }
  });
  it('recovers out-of-bounds and penetrated objects to the original socket without repairing or duplicating', () => {
    const f = setup();
    try {
      const object = f.sim.objects.objects.get('pickup')!;
      object.durability = 37;
      f.body(3).setTranslation({ x: 0, y: -8, z: 0 }, true);
      f.tick(27);
      expect(object.state).toBe('world');
      expect(object.durability).toBe(37);
      expect(object.pose.position.z).toBeCloseTo(0.7, 1);
      expect(f.events.filter((e) => e === 'recovery')).toHaveLength(1);
      f.body(3).setTranslation({ x: 4, y: 1, z: 1 }, true);
      f.body(3).setGravityScale(0, true);
      f.body(3).setLinvel({ x: 0, y: 0, z: 0 }, true);
      f.tick(60);
      expect(object.pose.position.x).toBeLessThan(3.8);
      expect(f.physics.colliderCount).toBe(prototypeDefinition.entities.length - 1);
    } finally {
      f.dispose();
    }
  });
  it('waits for an occupied recovery socket, then restores the original ID without repairing', () => {
    const f = setup();
    try {
      const object = f.sim.objects.objects.get('pickup')!;
      object.durability = 41;
      const obstacle = f.physics.world.createRigidBody(
        RAPIER.RigidBodyDesc.fixed().setTranslation(0, 1.2, 0.7),
      );
      f.physics.world.createCollider(RAPIER.ColliderDesc.cuboid(0.5, 0.8, 0.5), obstacle);
      f.body(3).setTranslation({ x: 0, y: -8, z: 1 }, true);
      f.tick(45);
      expect(object.state).toBe('recovery');
      expect(object.durability).toBe(41);
      expect(f.sim.objects.held('player')).toBeUndefined();
      expect(Math.hypot(f.body(3).linvel().x, f.body(3).linvel().y, f.body(3).linvel().z)).toBe(0);
      f.physics.world.removeRigidBody(obstacle);
      f.tick(4);
      expect(object.state).toBe('world');
      expect(object.id).toBe('pickup');
      expect(object.durability).toBe(41);
      expect(f.events.filter((e) => e === 'recovery')).toHaveLength(1);
    } finally {
      f.dispose();
    }
  });
  it('blocks rotation near a wall and keeps a held object from pushing the first-person camera', () => {
    const f = setup();
    try {
      const heavy = f.body(22);
      heavy.setTranslation({ x: 3.42, y: 1.5, z: 3.3 }, true);
      f.physics.setHeld('heavy-case', true);
      f.physics.world.propagateModifiedBodyPositionsToColliders();
      for (let i = 0; i < 60; i++) {
        f.physics.driveObject('heavy-case', { x: 3.42, y: 1.5, z: 3.3 }, Math.PI / 2, 1 / 30);
        f.physics.step(1 / 30);
      }
      const pose: ObjectPose = {
        position: { ...heavy.translation() },
        rotation: { ...heavy.rotation() },
      };
      expect(f.physics.isObjectClear('heavy-case', pose)).toBe(true);
      expect(Math.abs(pose.rotation.y)).toBeLessThan(0.4);
      f.physics.setHeld('pickup', true);
      f.body(3).setTranslation({ ...f.sim.player.position }, true);
      f.physics.world.propagateModifiedBodyPositionsToColliders();
      const origin = f.sim.player.position;
      const desired = { ...origin, y: origin.y + 0.65 };
      const output = { x: 0, y: 0, z: 0 };
      f.physics.clipCamera(origin, desired, output);
      expect(output.y).toBeCloseTo(desired.y);
    } finally {
      f.dispose();
    }
  });
  it('loses durability on a strong impact, keeps the broken object carryable and does not damage at rest', () => {
    const f = setup();
    try {
      const object = f.sim.objects.objects.get('pickup')!;
      f.body(3).setTranslation({ x: 1.8, y: 3.5, z: 2.5 }, true);
      f.body(3).setLinvel({ x: 0, y: -6, z: 0 }, true);
      f.tick(60);
      expect(object.durability).toBeLessThan(100);
      const durability = object.durability;
      f.tick(150);
      expect(object.durability).toBe(durability);
      expect(object.durability).toBeGreaterThanOrEqual(0);
      object.durability = 0;
      const p = object.pose.position;
      Object.assign(f.sim.player.position, { x: p.x, y: 0.9, z: p.z + 1.3 });
      expect(f.sim.objects.pickup('player', 'pickup')).toBe(true);
      expect(object.durability).toBe(0);
    } finally {
      f.dispose();
    }
  });
  it('reopens a sliding door when cargo occupies its closing aperture', () => {
    const f = setup();
    try {
      f.sim.doorOpen = true;
      f.tick(50);
      f.body(22).setTranslation({ x: 0, y: 0.5, z: -2 }, true);
      f.body(22).setLinvel({ x: 0, y: 0, z: 0 }, true);
      f.sim.doorOpen = false;
      f.tick();
      expect(f.sim.doorOpen).toBe(true);
      expect(f.sim.objects.objects.get('heavy-case')!.durability).toBe(100);
    } finally {
      f.dispose();
    }
  });
  it('does not finish using cargo outside the map even when it is near the end panel', () => {
    const f = setup([0, 0.9, -8]);
    try {
      f.body(3).setTranslation({ x: 0, y: 1, z: -10.6 }, true);
      f.input.interact = true;
      f.tick();
      expect(f.sim.completed).toBe(false);
      expect(f.events).toContain('blocked');
      expect(f.sim.objects.objects.get('pickup')!.invalidSeconds).toBeGreaterThan(0);
    } finally {
      f.dispose();
    }
  });
  it('uses actual device battery/readings and rejects use while both hands are occupied', () => {
    const f = setup([1.5, 0.9, 1.8]);
    try {
      for (let i = 0; i < 10; i++) {
        f.input.interact = true;
        f.tick();
      }
      const device = f.sim.devices.get('calibrator')!;
      expect(device.battery).toBe(0);
      expect(device.uses).toBe(10);
      expect(device.readings.some((r) => r.id === 'pickup')).toBe(true);
      f.input.interact = true;
      f.tick();
      expect(device.battery).toBe(0);
      expect(device.uses).toBe(10);
      expect(f.sim.interaction.prompt?.disabled).toBe('battery');
      device.battery = 100;
      Object.assign(f.sim.player.position, { x: -2.1, y: 0.9, z: 3.9 });
      expect(f.sim.objects.pickup('player', 'heavy-case')).toBe(true);
      const option = f.sim.interactables.get('calibrator')!.options('player')[0]!;
      expect(option.disabled).toBe('hands');
    } finally {
      f.dispose();
    }
  });
});
