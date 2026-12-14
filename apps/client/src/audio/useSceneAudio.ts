import { useEffect, useState } from 'react';
import { AudioManager } from '../rendering/AudioManager.js';
import { GameplayAudio } from './GameplayAudio.js';

/** Effect-owned to survive StrictMode replay; context remains lazy until a gesture. */
export function useSceneAudio(enabled = true): GameplayAudio | null {
  const [presenter, setPresenter] = useState<GameplayAudio | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const audio = new AudioManager(),
      current = new GameplayAudio(audio);
    let live = true;
    queueMicrotask(() => {
      if (live) setPresenter(current);
    });
    return () => {
      live = false;
      audio.dispose();
    };
  }, [enabled]);
  return presenter;
}
