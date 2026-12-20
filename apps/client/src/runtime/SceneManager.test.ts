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
});
