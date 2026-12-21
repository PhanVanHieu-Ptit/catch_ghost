import { describe, it, expect, vi } from 'vitest';
import { SceneManager } from './SceneManager.js';
import { AssetManager } from '../rendering/AssetManager.js';
import { activeAudio } from '../audio/AudioManager.js';

describe('sandbox lifecycle compatibility', () => {
  it('runs the existing simulation and ignores stale callbacks after destruction', async () => {
    vi.spyOn(AssetManager.prototype, 'preload').mockResolvedValue();
    const session = await SceneManager.load(
      () => {},
      () => {},
      new AbortController().signal,
    );
    try {
      expect(session.lifecycle.state).toBe('READY');
      session.tick(1, 0);
      expect(session.simulation.time).toBe(0);
      session.start();
      session.tick(1 / 30, 0);
      const time = session.simulation.time;
      expect(time).toBeGreaterThan(0);
      session.dispose();
      session.dispose();
      session.setPaused(false);
      session.attach({} as HTMLCanvasElement);
      session.tick(1, 0);
      expect(session.simulation.time).toBe(time);
      expect(session.simulation.registry.count).toBe(0);
      expect(session.debug().vertices).toHaveLength(0);
      expect(session.assets.materials.size).toBe(0);
      expect(session.audio.diagnostics.disposed).toBe(true);
    } finally {
      session.dispose();
    }
  });
  it('rolls back acquired assets and audio on preload failure or cancellation', async () => {
    const previous = activeAudio();
    const destroyed = vi.spyOn(AssetManager.prototype, 'dispose');
    vi.spyOn(AssetManager.prototype, 'preload').mockRejectedValueOnce(
      new Error('asset unavailable'),
    );
    await expect(
      SceneManager.load(
        () => {},
        () => {},
        new AbortController().signal,
      ),
    ).rejects.toThrow('asset unavailable');
    expect(destroyed).toHaveBeenCalledTimes(1);
    expect(activeAudio()).toBe(previous);
    const abort = new AbortController();
    await expect(
      SceneManager.load(
        (completed) => {
          if (completed === 1) abort.abort();
        },
        () => {},
        abort.signal,
      ),
    ).rejects.toThrow('cancelled');
    expect(destroyed).toHaveBeenCalledTimes(2);
    expect(activeAudio()).toBe(previous);
  });
  it('publishes completion before the HUD cadence and restarts with a clean world', async () => {
    vi.spyOn(AssetManager.prototype, 'preload').mockResolvedValue();
    const abort = new AbortController();
    const session = await SceneManager.load(
      () => {},
      () => {},
      abort.signal,
    );
    try {
      session.start();
      session.setPaused(true);
      session.tick(1, 0);
      expect(session.simulation.time).toBe(0);
      session.setPaused(false);
      vi.spyOn(session.simulation, 'step').mockImplementationOnce(() => {
        session.simulation.completed = true;
      });
      session.tick(1 / 30, 0);
      expect(session.lifecycle.state).toBe('RESULT');
      expect(session.store.getState().completed).toBe(true);
      session.setPaused(false);
      expect(session.loop.paused).toBe(true);
      abort.abort();
      expect(session.disposed).toBe(true);
      const replay = await SceneManager.load(
        () => {},
        () => {},
        new AbortController().signal,
      );
      try {
        expect(replay.simulation.time).toBe(0);
        expect(replay.simulation.completed).toBe(false);
        expect(replay.simulation.collected).toBe(false);
        expect(replay.simulation.registry).not.toBe(session.simulation.registry);
      } finally {
        replay.dispose();
      }
    } finally {
      session.dispose();
    }
  });
});
