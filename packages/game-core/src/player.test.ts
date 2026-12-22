import { describe, expect, it } from 'vitest';
import {
  PlayerController,
  type PlayerConfig,
  type PlayerGround,
  type PlayerInput,
} from './player.js';
import { GameLoop } from './engine.js';

const config: PlayerConfig = {
  walkSpeed: 3.2,
  sprintSpeed: 5,
  crouchSpeed: 1.6,
  jumpSpeed: 4.5,
  terminalSpeed: 18,
  maxStamina: 100,
  sprintDrain: 18,
  staminaRegen: 15,
  regenDelay: 1.5,
  sprintRecovery: 20,
  crouchHalfHeight: 0.25,
  maxSlopeDegrees: 45,
  slideSlopeDegrees: 50,
  stepHeight: 0.3,
  stepWidth: 0.2,
  groundSnap: 0.2,
  softLoad: 12,
  hardLoad: 28,
  minLoadSpeed: 0.55,
  stride: 1.5,
  cameraResponse: 18,
  thirdPersonDistance: 2.5,
  cameraRadius: 0.15,
  bobAmplitude: 0.025,
};
function setup() {
  const player = new PlayerController(config, 9.81);
  const input: PlayerInput = { moveX: 0, moveZ: 0, yaw: 0, pitch: 0, interact: false };
  const ground: PlayerGround & { grounded: boolean; ceiling: boolean } = {
    grounded: true,
    ceiling: false,
    setCrouched: (value) => value,
  };
  const tick = (n = 1) => {
    for (let i = 0; i < n; i++) {
      const move = player.prepare(1 / 30, input, ground);
      player.resolve(ground, Math.hypot(move.x, move.z));
    }
  };
  return { player, input, ground, tick };
}
describe('player movement rules', () => {
  it('normalizes diagonals, preserves analog magnitude, rotates with yaw and clamps untrusted axes', () => {
    const { player, input, ground } = setup();
    Object.assign(input, { moveX: 1, moveZ: -1 });
    let move = player.prepare(1 / 30, input, ground);
    expect(Math.hypot(move.x, move.z)).toBeCloseTo(3.2 / 30);
    Object.assign(input, { moveX: 0, moveZ: -0.5, yaw: Math.PI / 2 });
    move = player.prepare(1 / 30, input, ground);
    expect(move.x).toBeCloseTo(-1.6 / 30);
    expect(move.z).toBeCloseTo(0);
    Object.assign(input, { moveX: Infinity, moveZ: NaN, yaw: NaN });
    move = player.prepare(1 / 30, input, ground);
    expect(move.x).toBe(0);
    expect(move.z).toBe(0);
    input.moveZ = -500;
    expect(Math.abs(player.prepare(1 / 30, input, ground).z)).toBeCloseTo(3.2 / 30);
    expect(() => player.prepare(NaN, input, ground)).toThrow();
  });
  it('gives crouch precedence, blocks jumps under an overhang and applies load once', () => {
    const { player, input, ground, tick } = setup();
    Object.assign(input, { moveZ: -1, sprint: true, crouch: true, jump: true });
    tick();
    expect(player.state).toBe('Crouching');
    expect(player.movement.z).toBeCloseTo(-1.6 / 30);
    expect(player.stamina).toBe(100);
    input.crouch = false;
    ground.setCrouched = () => true;
    tick();
    expect(player.crouched).toBe(true);
    ground.setCrouched = (v) => v;
    player.setActivity({ carrying: true, twoHanded: true, loadKg: 28 });
    tick();
    expect(player.state).toBe('Carrying');
    expect(player.movement.z).toBeCloseTo((-3.2 * 0.55) / 30);
    expect(player.stamina).toBe(100);
  });
  it('jumps only from ground, falls at terminal speed and stops ascending on a ceiling', () => {
    const { player, input, ground } = setup();
    input.jump = true;
    player.prepare(1 / 30, input, ground);
    expect(input.jump).toBe(false);
    ground.grounded = false;
    player.resolve(ground, 0);
    expect(player.state).toBe('Jumping');
    const velocity = player.verticalSpeed;
    input.jump = true;
    player.prepare(1 / 30, input, ground);
    expect(player.verticalSpeed).toBeLessThan(velocity);
    ground.ceiling = true;
    player.resolve(ground, 0);
    expect(player.verticalSpeed).toBe(0);
    ground.ceiling = false;
    for (let i = 0; i < 100; i++) player.prepare(1 / 30, input, ground);
    expect(player.state).toBe('Falling');
    expect(player.verticalSpeed).toBe(-18);
    ground.grounded = true;
    player.resolve(ground, 0);
    expect(player.state).toBe('Idle');
    expect(player.verticalSpeed).toBe(0);
  });
});
describe('stamina and simulation time', () => {
  it('drains only when running, exhausts without jitter, waits, regenerates and recovers', () => {
    const { player, input, tick } = setup();
    input.sprint = true;
    tick(60);
    expect(player.stamina).toBe(100);
    input.moveZ = -1;
    tick(30);
    expect(player.stamina).toBeCloseTo(82);
    expect(player.state).toBe('Running');
    player.stamina = 0.1;
    tick();
    expect(player.stamina).toBe(0);
    expect(player.state).toBe('Walking');
    tick(30);
    expect(player.stamina).toBe(0);
    tick(30);
    expect(player.stamina).toBeCloseTo(7.5);
    expect(player.state).toBe('Walking');
    input.sprint = false;
    tick(30);
    expect(player.stamina).toBeCloseTo(22.5);
    input.sprint = true;
    tick();
    expect(player.state).toBe('Running');
  });
  it('has identical stamina and distance at 30/60/144 FPS and freezes on solo pause', () => {
    const run = (fps: number) => {
      const { player, input, ground } = setup();
      input.moveZ = -1;
      input.sprint = true;
      let distance = 0;
      const loop = new GameLoop({ fixedStepHz: 30, maxCatchupSteps: 5 }, (dt) => {
        const move = player.prepare(dt, input, ground);
        distance += Math.hypot(move.x, move.z);
      });
      for (let i = 0; i < fps * 2; i++) loop.advance(1 / fps);
      const stamina = player.stamina;
      loop.setPaused(true);
      loop.advance(30);
      expect(player.stamina).toBe(stamina);
      return { stamina, distance };
    };
    expect(run(30).stamina).toBeCloseTo(64);
    expect(run(30).distance).toBeCloseTo(10);
    expect(run(60)).toEqual(run(30));
    expect(run(144)).toEqual(run(30));
  });
});
describe('state priority and activity transitions', () => {
  it('keeps hide/captured authoritative, blocks locomotion and restores activity on release', () => {
    const { player, input, ground, tick } = setup();
    Object.assign(input, { moveX: 1, moveZ: -1, sprint: true, jump: true });
    player.setActivity({ hiding: true, carrying: true, loadKg: 2 });
    tick();
    expect(player.state).toBe('Hiding');
    expect(player.crouched).toBe(true);
    expect(player.movement.x).toBe(0);
    expect(player.movement.z).toBe(0);
    expect(player.verticalSpeed).toBe(0);
    expect(player.stamina).toBe(100);
    expect(player.beginInteraction()).toBe(false);
    player.setActivity({ hiding: false, interacting: true });
    tick();
    expect(player.state).toBe('Interacting');
    player.setActivity({ captured: true });
    expect(player.state).toBe('Captured');
    input.jump = true;
    tick();
    expect(player.state).toBe('Captured');
    expect(player.moving).toBe(false);
    expect(player.running).toBe(false);
    expect(player.footstep).toBe(false);
    expect(player.beginInteraction()).toBe(false);
    ground.grounded = false;
    player.prepare(1 / 30, input, ground);
    expect(player.state).toBe('Captured');
    expect(player.movement.y).toBeLessThan(0);
    ground.grounded = true;
    player.setActivity({ captured: false, interacting: false });
    tick();
    expect(player.state).toBe('Carrying');
  });
  it('transitions through every grounded activity and releases state when conditions end', () => {
    const { player, input, tick } = setup();
    tick();
    expect(player.state).toBe('Idle');
    input.moveZ = -1;
    tick();
    expect(player.state).toBe('Walking');
    input.sprint = true;
    tick();
    expect(player.state).toBe('Running');
    input.crouch = true;
    tick();
    expect(player.state).toBe('Crouching');
    input.crouch = false;
    tick();
    expect(player.beginInteraction()).toBe(true);
    expect(player.state).toBe('Interacting');
    tick();
    expect(player.state).toBe('Running');
    player.setActivity({ carrying: true });
    tick();
    expect(player.state).toBe('Carrying');
    player.setActivity({ capturing: true });
    tick();
    expect(player.state).toBe('Capturing');
    expect(player.movement.z).toBeCloseTo(-3.2 / 30);
    expect(player.beginInteraction()).toBe(false);
    player.setActivity({ incapacitated: true });
    Object.assign(input, { interact: true, jump: true });
    tick();
    expect(player.state).toBe('Incapacitated');
    expect(player.movement.x).toBe(0);
    expect(player.movement.z).toBe(0);
    expect(player.beginInteraction()).toBe(false);
    player.setActivity({ incapacitated: false, carrying: false, capturing: false });
    input.moveZ = 0;
    tick();
    expect(player.state).toBe('Idle');
  });
  it('counts footsteps from actual grounded travel, never input against a wall or airborne time', () => {
    const { player, input, ground } = setup();
    input.moveZ = -1;
    for (let i = 0; i < 30; i++) {
      player.prepare(1 / 30, input, ground);
      player.resolve(ground, 0);
      expect(player.footstep).toBe(false);
    }
    player.resolve(ground, 1.6);
    expect(player.footstep).toBe(true);
    player.prepare(1 / 30, input, ground);
    ground.grounded = false;
    player.resolve(ground, 10);
    expect(player.footstep).toBe(false);
    expect(player.distance).toBe(1.6);
  });
});
