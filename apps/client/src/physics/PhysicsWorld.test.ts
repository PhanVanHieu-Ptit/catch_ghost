import { beforeAll, describe, expect, it } from 'vitest';
import {
  GameLoop,
  PrototypeSimulation,
  type EngineInput,
  type PrototypeEvent,
} from '@da-hanh/game-core';
import { defaultSimulationConfig, prototypeDefinition } from '@da-hanh/content';
import { PhysicsWorld, preloadPhysics } from './PhysicsWorld.js';

beforeAll(preloadPhysics);
function setup() {
  const physics = new PhysicsWorld(prototypeDefinition);
  const events: PrototypeEvent[] = [];
  const sim = new PrototypeSimulation(prototypeDefinition, physics, (event) => events.push(event));
  const input: EngineInput = { moveX: 0, moveZ: 0, yaw: 0, pitch: 0, interact: false };
  const tick = (count = 1) => {
    for (let i = 0; i < count; i++) sim.step(1 / 30, input);
  };
  return { physics, sim, input, tick, events };
}
describe('Rapier sandbox integration', () => {
  it.each([15, 20])(
    'checks cargo clearance after a %s tick sprint and stands after backing away',
    (steps) => {
      const { physics, sim, input, tick } = setup();
      try {
        tick(15);
        Object.assign(input, { moveZ: -1, sprint: true });
        tick(steps);
        Object.assign(input, { moveZ: 0, sprint: false, crouch: true });
        tick(10);
        input.crouch = false;
        tick(10);
        // The dynamic sample now overlaps the standing volume; do not expand into it.
        expect(sim.controller.crouched).toBe(true);
        input.moveZ = 1;
        tick(20);
        input.moveZ = 0;
        tick();
        expect(sim.controller.crouched).toBe(false);
        expect(sim.controller.state).toBe('Idle');
      } finally {
        physics.dispose();
      }
    },
  );
  it('keeps the capsule on the floor and blocks walls and the closed door', () => {
    const { physics, sim, input, tick } = setup();
    try {
      tick(90);
      expect(sim.player.position.y).toBeGreaterThan(0.84);
      input.moveX = 1;
      tick(90);
      expect(sim.player.position.x).toBeLessThan(3.6);
      input.moveX = -1;
      tick(31);
      input.moveX = 0;
      input.moveZ = -1;
      tick(150);
      expect(sim.player.position.z).toBeGreaterThan(-1.6);
    } finally {
      physics.dispose();
    }
  });
  it('validates reach and line of sight against the nearest collider', () => {
    const { physics } = setup();
    try {
      expect(physics.trace({ x: 0, y: 1.55, z: 3.5 }, { x: 0, y: 0, z: -1 }, 2.2)).toBeNull();
      expect(physics.trace({ x: 0, y: 1.55, z: 2.5 }, { x: 0, y: 0, z: -1 }, 2.2)).toBe('pickup');
      expect(physics.trace({ x: 0, y: 1.55, z: -1 }, { x: 0, y: 0, z: -1 }, 15)).toBe('door');
      expect(physics.trace({ x: 2, y: 1.55, z: -1 }, { x: 0, y: 0, z: -1 }, 15)).toBe('front-east');
    } finally {
      physics.dispose();
    }
  });
  it('supports a full pickup, door, corridor and finish route without duplicate collection', () => {
    const { physics, sim, input, tick, events } = setup();
    try {
      input.moveZ = -1;
      tick(8);
      input.moveZ = 0;
      input.interact = true;
      tick();
      expect(sim.collected).toBe(true);
      expect(sim.registry.require('pickup').active).toBe(true);
      expect(sim.objects.held('player')?.id).toBe('pickup');
      expect(physics.colliderCount).toBe(prototypeDefinition.entities.length - 1);
      input.interact = true;
      tick();
      expect(events.filter((event) => event === 'pickup')).toHaveLength(1);
      input.moveZ = -1;
      tick(27);
      input.moveZ = 0;
      input.interact = true;
      tick();
      expect(sim.doorOpen).toBe(true);
      tick(60);
      input.moveZ = -1;
      tick(76);
      input.moveZ = 0;
      input.interact = true;
      tick();
      expect(sim.completed).toBe(true);
      expect(events.at(-1)).toBe('finish');
      const time = sim.time;
      tick(60);
      expect(sim.time).toBe(time);
    } finally {
      physics.dispose();
      physics.dispose();
    }
  });
  it('moves the same distance at 30, 60 and 144 render FPS and pauses the entire simulation', () => {
    const run = (fps: number) => {
      const { physics, sim, input } = setup();
      input.moveX = 0.5;
      const loop = new GameLoop(defaultSimulationConfig, (dt) => sim.step(dt, input));
      try {
        for (let i = 0; i < fps; i++) loop.advance(1 / fps);
        const x = sim.player.position.x;
        const time = sim.time;
        loop.setPaused(true);
        loop.advance(30);
        expect(sim.time).toBe(time);
        expect(sim.player.position.x).toBe(x);
        loop.setPaused(false);
        loop.advance(1 / 30);
        expect(sim.time).toBeCloseTo(time + 1 / 30);
        return x;
      } finally {
        physics.dispose();
      }
    };
    expect(run(144)).toBeCloseTo(run(30), 5);
    expect(run(60)).toBeCloseTo(run(30), 5);
  });
  it('keeps the wall switch reachable when the door is fully open', () => {
    const config = {
      ...prototypeDefinition,
      entities: prototypeDefinition.entities.map((entity) =>
        entity.id === 'player' ? { ...entity, position: [1.08, 0.9, -0.4] as const } : entity,
      ),
    };
    const physics = new PhysicsWorld(config);
    const sim = new PrototypeSimulation(config, physics, () => undefined);
    const input: EngineInput = { moveX: 0, moveZ: 0, yaw: 0, pitch: 0, interact: true };
    try {
      sim.step(1 / 30, input);
      expect(sim.doorOpen).toBe(true);
      for (let i = 0; i < 60; i++) sim.step(1 / 30, input);
      expect(sim.interaction.target).toBe('door-switch-room');
      input.interact = true;
      sim.step(1 / 30, input);
      expect(sim.doorOpen).toBe(false);
      for (let i = 0; i < 60; i++) sim.step(1 / 30, input);
      expect(sim.door.position.y).toBeCloseTo(sim.door.definition.position[1]);
    } finally {
      physics.dispose();
    }
  });
  it('rejects the end action when the sample has not been collected', () => {
    const config = {
      ...prototypeDefinition,
      entities: prototypeDefinition.entities.map((entity) =>
        entity.id === 'player' ? { ...entity, position: [0, 0.9, -8] as const } : entity,
      ),
    };
    const physics = new PhysicsWorld(config);
    const events: PrototypeEvent[] = [];
    const sim = new PrototypeSimulation(config, physics, (event) => events.push(event));
    try {
      sim.step(1 / 30, { moveX: 0, moveZ: 0, yaw: 0, pitch: 0, interact: true });
      expect(sim.completed).toBe(false);
      expect(events).toEqual(['blocked']);
      sim.collected = true;
      sim.step(1 / 30, { moveX: 0, moveZ: 0, yaw: 0, pitch: 0, interact: true });
      expect(sim.completed).toBe(false);
      expect(events).toEqual(['blocked', 'blocked']);
    } finally {
      physics.dispose();
    }
  });
  it('reopens the door before closing into an occupied aperture', () => {
    const { physics, sim, input, tick } = setup();
    try {
      physics.remove('pickup');
      sim.doorOpen = true;
      tick(60);
      input.moveZ = -1;
      tick(50);
      input.moveZ = 0;
      expect(Math.abs(sim.player.position.z + 2)).toBeLessThan(0.8);
      sim.doorOpen = false;
      tick();
      expect(sim.doorOpen).toBe(true);
    } finally {
      physics.dispose();
    }
  });
});
