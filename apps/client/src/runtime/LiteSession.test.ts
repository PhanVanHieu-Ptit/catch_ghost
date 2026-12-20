import { afterEach, describe, expect, it, vi } from 'vitest';
import { liteConfig } from '@da-hanh/content';
import type { LiteConfig } from '@da-hanh/shared';
import { activeAudio } from '../audio/AudioManager.js';
import * as physicsModule from '../physics/PhysicsWorld.js';
import { LiteSession } from './LiteSession.js';

const sessions: LiteSession[] = [];
afterEach(() => {
  for (const session of sessions) session.dispose();
  sessions.length = 0;
});
async function setup(config: LiteConfig = liteConfig) {
  const s = await LiteSession.load('physics-13', 'carrier', new AbortController().signal, config);
  sessions.push(s);
  s.run.start();
  s.input.look(s.input.state.yaw / 0.002, 0);
  const tick = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds * 30); i++) s.tick(1 / 30);
  };
  tick(0.2);
  return { s, tick };
}
describe('Lite Rapier world integration', () => {
  it('cancels a late preload, rolls back failed initialization, and leaves the previous audio owner intact', async () => {
    const { s } = await setup();
    let ready = () => {};
    const preload = vi.spyOn(physicsModule, 'preloadPhysics').mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          ready = resolve;
        }),
    );
    const abort = new AbortController();
    const pending = LiteSession.load('late', 'quiet', abort.signal);
    abort.abort();
    ready();
    await expect(pending).rejects.toThrow('canceled');
    preload.mockRestore();
    await expect(LiteSession.load('', 'quiet', new AbortController().signal)).rejects.toThrow(
      'identity',
    );
    expect(activeAudio()).toBe(s.audio);
    expect(s.audio.diagnostics.disposed).toBe(false);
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
