import { afterEach, describe, expect, it, vi } from 'vitest';
import { liteConfig } from '@da-hanh/content';
import type { LiteConfig } from '@da-hanh/shared';
import { activeAudio } from '../audio/AudioManager.js';
import * as physicsModule from '../physics/PhysicsWorld.js';
import { LiteSession } from './LiteSession.js';
import { SceneManager } from './SceneManager.js';

const sessions: LiteSession[] = [];
afterEach(() => {
  for (const session of sessions) session.dispose();
  sessions.length = 0;
});
async function setup(config: LiteConfig = liteConfig) {
  const s = await LiteSession.load('physics-13', 'carrier', new AbortController().signal, config);
  sessions.push(s);
  s.start();
  s.input.look(s.input.state.yaw / 0.002, 0);
  const tick = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds * 30); i++) s.tick(1 / 30);
  };
  tick(0.2);
  return { s, tick };
}
describe('Lite Rapier world integration', () => {
  it('publishes changed prompts immediately, maintains interaction state and limits idle HUD updates', async () => {
    const config = {
      ...liteConfig,
      runtime: { ...liteConfig.runtime, hudHz: 1 },
      map: { ...liteConfig.map, player: [-3, 1, 4.2] as const },
    };
    const { s, tick } = await setup(config);
    const publish = vi.fn();
    const stop = s.store.subscribe(publish);
    s.input.look(0, 300);
    tick(1 / 30);
    expect(s.store.getState().prompt?.action).toBe('pickup');
    expect(publish).toHaveBeenCalledTimes(1);
    s.input.interact();
    tick(1 / 30);
    expect(s.store.getState().playerState).toBe('Interacting');
    tick(0.2);
    expect(s.motor.state).toBe('Interacting');
    tick(0.6);
    expect(s.motor.state).toBe('Carrying');
    expect(s.store.getState().playerState).toBe('Carrying');
    publish.mockClear();
    tick(0.5);
    expect(publish).not.toHaveBeenCalled();
    stop();
  });
  it('enters hide through reach/LOS, blocks movement and jumps, then leaves on interaction', async () => {
    const config = {
      ...liteConfig,
      map: { ...liteConfig.map, player: [-10.4, 1, -1.5] as const },
    };
    const { s, tick } = await setup(config);
    const p = s.registry.require('player').position;
    s.input.look(0, Math.atan2(p.y + s.eyeOffset - 0.8, 1.2) / 0.002);
    tick(1 / 30);
    expect(s.run.prompt()).toMatchObject({ action: 'hide', disabled: null });
    s.input.interact();
    tick(1 / 30);
    expect(s.motor.state).toBe('Hiding');
    expect(s.store.getState().playerState).toBe('Hiding');
    const before = { ...p };
    s.input.joystick(1, 1, -1);
    s.input.touch(2, 'sprint');
    s.input.command('jump');
    tick(0.3);
    expect(p.x).toBeCloseTo(before.x);
    expect(p.z).toBeCloseTo(before.z);
    expect(s.motor.crouched).toBe(true);
    expect(s.motor.running).toBe(false);
    expect(s.motor.grounded).toBe(true);
    s.input.interact();
    tick(1 / 30);
    expect(s.run.hidden).toBe(false);
    tick(0.1);
    expect(s.motor.state).toBe('Running');
    expect(p.x).toBeGreaterThan(before.x);
  });
  it('sets Captured and clears commands when an authoritative lethal hit ends the run', async () => {
    const { s, tick } = await setup();
    const step = s.run.step.bind(s.run);
    vi.spyOn(s.run, 'step').mockImplementationOnce((dt, frame) => {
      step(dt, frame);
      s.run.damage(s.config.health, 'lethal-hit');
    });
    s.input.joystick(1, 1, 0);
    s.input.touch(2, 'sprint');
    tick(1 / 30);
    expect(s.store.getState().result?.outcome).toBe('Dead');
    expect(s.store.getState().playerState).toBe('Captured');
    expect(s.motor.moving).toBe(false);
    expect(s.input.sample().moveX).toBe(0);
    const position = { ...s.registry.require('player').position };
    tick(1);
    expect(s.registry.require('player').position).toEqual(position);
  });
  it('reserves loading and live sessions across scene types, cancels late preload and rolls back initialization', async () => {
    const { s } = await setup();
    await expect(
      LiteSession.load('duplicate', 'quiet', new AbortController().signal),
    ).rejects.toThrow('already active');
    await expect(
      SceneManager.load(
        () => {},
        () => {},
        new AbortController().signal,
      ),
    ).rejects.toThrow('already active');
    expect(activeAudio()).toBe(s.audio);
    s.dispose();
    const previous = activeAudio();
    let ready = () => {};
    const preload = vi.spyOn(physicsModule, 'preloadPhysics').mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          ready = resolve;
        }),
    );
    const abort = new AbortController();
    const pending = LiteSession.load('late', 'quiet', abort.signal);
    await expect(
      LiteSession.load('duplicate', 'quiet', new AbortController().signal),
    ).rejects.toThrow('already active');
    abort.abort();
    // A replacement can start immediately; completion of the old request cannot release its lease.
    preload.mockRestore();
    const replacement = await LiteSession.load(
      'replacement',
      'quiet',
      new AbortController().signal,
    );
    sessions.push(replacement);
    ready();
    await expect(pending).rejects.toThrow('canceled');
    await expect(
      LiteSession.load('duplicate', 'quiet', new AbortController().signal),
    ).rejects.toThrow('already active');
    expect(activeAudio()).toBe(replacement.audio);
    replacement.dispose();
    await expect(LiteSession.load('', 'quiet', new AbortController().signal)).rejects.toThrow(
      'identity',
    );
    expect(activeAudio()).toBe(previous);
    const { s: recovered } = await setup();
    expect(recovered.lifecycle.state).toBe('PLAYING');
  });
  it('ignores stale frame, attach and UI commands after destruction without publishing', async () => {
    const { s } = await setup();
    const snapshot = s.store.getState(),
      time = s.run.time;
    const updates = vi.fn();
    const stop = s.store.subscribe(updates);
    s.dispose();
    s.dispose();
    s.attach({} as HTMLCanvasElement);
    s.setPaused(false);
    s.confirmEarly(true);
    s.drop('loot.0');
    s.abandon();
    s.toggleAudio();
    expect(s.tick(1)).toBe(1);
    expect(s.run.time).toBe(time);
    expect(s.store.getState()).toBe(snapshot);
    expect(updates).not.toHaveBeenCalled();
    stop();
  });
  it('uses configured catch-up and door transforms while sharing one seeded layout with the authority', async () => {
    const config = {
      ...liteConfig,
      runtime: { maxCatchupSteps: 2, hudHz: 5 },
      world: { ...liteConfig.world, doorLift: 4.4, switchOffset: [-0.9, -0.3, 0.4] as const },
    };
    const { s } = await setup(config);
    const before = s.run.time;
    s.tick(1);
    expect(s.run.time - before).toBeCloseTo(2 / config.fixedStepHz);
    expect(s.loop.droppedSeconds).toBeCloseTo(1 - 2 / config.fixedStepHz);
    const door = s.registry.require(s.run.layout.initiallyOpen);
    expect(door.position.y).toBeCloseTo(door.definition.position[1] + 4.4);
    const marker = s.fixtures.switches[0]!;
    expect(
      s.physics.trace(
        { x: marker.position[0], y: marker.position[1], z: marker.position[2] + 0.6 },
        { x: 0, y: 0, z: -1 },
        1,
        'player',
      ),
    ).toBe(marker.id);
    expect(s.run.layout.loot.map((item) => item.id)).toEqual(
      s.fixtures.loot.map((fixture) => fixture.id),
    );
  });
  it('shares walls, cover and dynamic doors between movement, AI segment checks and LOS', async () => {
    const { s, tick } = await setup();
    expect(s.physics.lineOfSight({ x: 0, y: 1.45, z: 4 }, { x: 0, y: 1.45, z: -4 })).toBe(false);
    expect(s.physics.segmentClear({ x: 0, z: 4 }, { x: 0, z: -4 }, 0.34, 1.4)).toBe(false);
    s.input.joystick(1, 0, -1);
    tick(3);
    s.input.release(1);
    expect(s.registry.require('player').position.z).toBeGreaterThan(0.4);
    const closed = [...s.run.doors].find(([, open]) => !open)![0];
    const d = s.registry.require(closed),
      x = d.position.x;
    expect(s.physics.segmentClear({ x, z: 1 }, { x, z: -1 }, 0.34, 1.4)).toBe(false);
    d.position.y += 3.6;
    s.physics.moveDoor(closed, d.position);
    s.physics.step(1 / 30);
    expect(s.physics.segmentClear({ x, z: 1 }, { x, z: -1 }, 0.34, 1.4)).toBe(true);
    // A standing eye sees over a low crate; crouched eye is occluded by that same collider.
    expect(s.physics.lineOfSight({ x: -4, y: 1.6, z: -8 }, { x: -4, y: 1.6, z: -12 })).toBe(true);
    expect(s.physics.lineOfSight({ x: -4, y: 1, z: -8 }, { x: -4, y: 1, z: -12 })).toBe(false);
  });
  it('uses real aim/reach to collect and safely restores the same collider on drop; pause freezes the run', async () => {
    const config = { ...liteConfig, map: { ...liteConfig.map, player: [-3, 1, 4.2] as const } };
    const { s, tick } = await setup(config),
      initial = s.physics.colliderCount;
    s.input.look(0, 300);
    tick(0.1);
    expect(s.run.prompt()?.action).toBe('pickup');
    s.input.interact();
    tick(0.8);
    const item = s.run.bag[0]!;
    expect(item.id).toBe('loot.0');
    expect(s.physics.colliderCount).toBe(initial - 1);
    expect(s.registry.require(item.id).active).toBe(false);
    s.drop(item.id);
    expect(item.custody).toBe('world');
    expect(s.physics.colliderCount).toBe(initial);
    expect(s.registry.require(item.id).active).toBe(true);
    const time = s.run.time;
    s.setPaused(true);
    tick(1);
    expect(s.run.time).toBe(time);
    s.setPaused(false);
    tick(0.2);
    expect(s.run.time).toBeGreaterThan(time);
    s.dispose();
    s.dispose();
    expect(s.audio.diagnostics.disposed).toBe(true);
    expect(s.registry.count).toBe(0);
  });
  it('cancels a loading request before constructing a world', async () => {
    const abort = new AbortController();
    abort.abort();
    await expect(LiteSession.load('cancel', 'quiet', abort.signal)).rejects.toThrow('canceled');
  });
  it('refuses to close a door on the player or spirit, then closes after both clear it', async () => {
    const config = { ...liteConfig, map: { ...liteConfig.map, player: [-5, 1, 0.5] as const } };
    const { s, tick } = await setup(config);
    expect(s.run.doors.get('door.west')).toBe(false);
    expect(s.run.prompt()?.action).toBe('door');
    s.input.interact();
    tick(0.1);
    expect(s.run.doors.get('door.west')).toBe(true);
    const aimSwitch = () => {
      const p = s.registry.require('player').position,
        x = -6.3,
        z = 0.25;
      const yaw = Math.atan2(p.x - x, p.z - z),
        pitch = Math.atan2(0.95 - p.y - s.eyeOffset, Math.hypot(p.x - x, p.z - z));
      s.input.look(-(yaw - s.input.state.yaw) / 0.002, -(pitch - s.input.state.pitch) / 0.002);
      tick(0.1);
    };
    aimSwitch();
    s.input.interact();
    tick(0.1);
    expect(s.run.doors.get('door.west')).toBe(true);
    expect(s.run.notice).toBe('blocked');
    s.input.look(s.input.state.yaw / 0.002, s.input.state.pitch / 0.002);
    s.input.joystick(1, 0, 1);
    tick(0.35);
    s.input.release(1);
    aimSwitch();
    const g = s.run.ghosts.ghosts.get('lite-spirit')!;
    g.position = { x: -5, z: 0 };
    s.input.interact();
    tick(0.1);
    expect(s.run.doors.get('door.west')).toBe(true);
    g.position = { ...g.origin };
    s.input.interact();
    tick(0.1);
    expect(s.run.doors.get('door.west')).toBe(false);
    expect(s.physics.segmentClear({ x: -5, z: 1 }, { x: -5, z: -1 }, 0.34, 1.4)).toBe(false);
  });
});

describe('Lite session state machine', () => {
  it('stays READY without advancing until start, and abort remains effective after load', async () => {
    const abort = new AbortController();
    const s = await LiteSession.load('ready', 'carrier', abort.signal);
    sessions.push(s);
    expect(s.lifecycle.state).toBe('READY');
    s.tick(3);
    expect(s.run.time).toBe(0);
    s.setPaused(true);
    s.start();
    expect(s.lifecycle.state).toBe('PAUSED');
    s.tick(3);
    expect(s.run.time).toBe(0);
    s.setPaused(false);
    s.tick(1 / 30);
    expect(s.lifecycle.state).toBe('PLAYING');
    expect(s.run.time).toBeGreaterThan(0);
    abort.abort();
    expect(s.disposed).toBe(true);
    expect(s.lifecycle.state).toBe('DISPOSED');
    expect(s.registry.count).toBe(0);
    expect(s.audio.diagnostics.disposed).toBe(true);
  });
  it('pauses extraction without advancing its timer, resumes the same phase and cannot resume a result', async () => {
    const config = {
      ...liteConfig,
      extractionSeconds: 0.2,
      map: {
        ...liteConfig.map,
        player: [liteConfig.map.exit[0], 1, liteConfig.map.exit[2] - 1] as const,
      },
    };
    const { s, tick } = await setup(config);
    s.input.interact();
    tick(1 / 30);
    s.confirmEarly(true);
    expect(s.lifecycle.state).toBe('EXTRACTING');
    const extraction = s.run.snapshot().extraction,
      time = s.run.time;
    s.setPaused(true);
    tick(1);
    expect(s.run.snapshot().extraction).toBe(extraction);
    expect(s.run.time).toBe(time);
    s.setPaused(false);
    expect(s.lifecycle.state).toBe('EXTRACTING');
    tick(0.3);
    expect(s.lifecycle.state).toBe('RESULT');
    expect(s.store.getState().result?.outcome).toBe('Withdrawn');
    const result = s.store.getState().result;
    s.setPaused(false);
    s.abandon();
    tick(1);
    expect(s.store.getState().result).toBe(result);
    expect(s.loop.paused).toBe(true);
  });
  it('turns start/step failures into ERROR, releases resources and refuses stale callbacks', async () => {
    const { s } = await setup();
    vi.spyOn(s.run, 'step').mockImplementationOnce(() => {
      throw new Error('world unavailable');
    });
    expect(() => s.tick(1 / 30)).not.toThrow();
    expect(s.lifecycle.state).toBe('ERROR');
    expect(s.registry.count).toBe(0);
    expect(s.audio.diagnostics.disposed).toBe(true);
    const next = await LiteSession.load('retry', 'quiet', new AbortController().signal);
    sessions.push(next);
    vi.spyOn(next.run, 'start').mockImplementationOnce(() => {
      throw new Error('spawn unavailable');
    });
    next.start();
    expect(next.lifecycle.state).toBe('ERROR');
    expect(next.audio.diagnostics.disposed).toBe(true);
    s.setPaused(false);
    expect(s.tick(1)).toBe(1);
    expect(s.lifecycle.state).toBe('ERROR');
  });
  it('creates fresh player, ghost, inventory, timer and mission state on replay', async () => {
    const config = { ...liteConfig, map: { ...liteConfig.map, player: [-3, 1, 4.2] as const } };
    const { s, tick } = await setup(config);
    s.input.look(0, 300);
    tick(0.1);
    s.input.interact();
    tick(0.8);
    expect(s.run.bag).toHaveLength(1);
    s.motor.stamina = 10;
    s.run.health = 30;
    s.run.battery = 5;
    s.setPaused(true);
    s.abandon();
    expect(s.lifecycle.state).toBe('RESULT');
    expect(s.store.getState().result?.outcome).toBe('Abandoned');
    const oldId = s.run.runId,
      oldGhost = s.run.ghosts.ghosts.get('lite-spirit');
    s.dispose();
    const replay = await LiteSession.load(s.seed, s.kit, new AbortController().signal, config);
    sessions.push(replay);
    expect(replay.run.runId).not.toBe(oldId);
    expect(replay.run.time).toBe(0);
    expect(replay.run.phase).toBe('Preparing');
    expect(replay.run.bag).toEqual([]);
    expect(replay.run.health).toBe(config.health);
    expect(replay.run.battery).toBe(100);
    expect(replay.run.result).toBeNull();
    expect(replay.motor.stamina).toBe(replay.maxStamina);
    expect(replay.run.layout.loot.every((item) => item.custody === 'world')).toBe(true);
    for (const [id, open] of replay.run.doors)
      expect(open).toBe(id === replay.run.layout.initiallyOpen);
    replay.start();
    expect(replay.run.ghosts.ghosts.get('lite-spirit')).not.toBe(oldGhost);
    expect(replay.registry).not.toBe(s.registry);
    expect(replay.run.position).toEqual({
      x: config.map.player[0],
      y: config.map.player[1],
      z: config.map.player[2],
    });
  });
});
