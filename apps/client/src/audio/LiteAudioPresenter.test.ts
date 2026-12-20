import { describe, it, expect, vi } from 'vitest';
import { ghostCatalog, liteConfig } from '@da-hanh/content';
import { LiteRun } from '@da-hanh/game-core';
import { LiteAudioPresenter } from './LiteAudioPresenter.js';

describe('Lite audio presentation', () => {
  it('plays all notices within one tick and stops consuming after disposal', () => {
    const run = new LiteRun(
      liteConfig,
      'audio-13',
      'carrier',
      'run-audio',
      {
        lineOfSight: () => false,
        segmentClear: () => true,
        removeLoot: () => {},
        placeLoot: () => true,
        door: () => true,
      },
      ghostCatalog,
    );
    const audio = { play: vi.fn(), footstep: vi.fn(), setMusic: vi.fn(), setListener: vi.fn() };
    const presenter = new LiteAudioPresenter(audio, run);
    try {
      run.start();
      run.toggleLight();
      run.toggleLight();
      expect(audio.play.mock.calls.map(([sound]) => sound)).toEqual(['equipment', 'equipment']);
      presenter.update(run.position, 0, true);
      expect(audio.footstep).toHaveBeenCalledWith('concrete');
      expect(audio.setMusic).toHaveBeenCalledWith('calm');
      presenter.dispose();
      presenter.dispose();
      run.toggleLight();
      presenter.update(run.position, 0, true);
      expect(audio.play).toHaveBeenCalledTimes(2);
      expect(audio.footstep).toHaveBeenCalledTimes(1);
    } finally {
      presenter.dispose();
      run.dispose();
    }
  });
});
