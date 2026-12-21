import type { GameLoop } from '@da-hanh/game-core';
import type { AudioManager } from '../audio/AudioManager.js';
import type { InputManager } from '../input/InputManager.js';
import type { SessionLifecycle } from './SessionLifecycle.js';

/** Runtime owns suspension and DOM listeners; React only presents the lifecycle snapshot. */
export function bindSessionRuntime(
  lifecycle: SessionLifecycle,
  runtime: {
    loop: Pick<GameLoop, 'setPaused'>;
    input: Pick<InputManager, 'setEnabled' | 'reset'>;
    audio: Pick<AudioManager, 'setScenePaused'>;
  },
): void {
  const sync = () => {
    const paused = !lifecycle.running;
    runtime.loop.setPaused(paused);
    runtime.input.setEnabled(!paused);
    runtime.audio.setScenePaused(paused);
  };
  lifecycle.resources.defer(lifecycle.store.subscribe(sync));
  sync();
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blur = () => lifecycle.setPaused(true);
  const visibility = () => {
    if (document.hidden) blur();
  };
  // Canvas/ResizeObserver owns projection and buffer size. Clear held gestures on rotation/resize.
  const resize = () => runtime.input.reset();
  window.addEventListener('blur', blur);
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', visibility);
  lifecycle.resources.defer(() => {
    window.removeEventListener('blur', blur);
    window.removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', visibility);
  });
  if (document.hidden || (typeof document.hasFocus === 'function' && !document.hasFocus())) blur();
}
