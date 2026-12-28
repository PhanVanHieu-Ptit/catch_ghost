import { createStore } from 'zustand/vanilla';
import { mini2dStory, parseMiniStorySave } from '@da-hanh/content';
import {
  decideMiniStory,
  emptyMiniStory,
  miniChapterUnlocked,
  rememberMiniStory,
} from '@da-hanh/game-core';
import type { MiniResult, MiniStoryProgress, MiniStoryView } from '@da-hanh/shared';
export const MINI_STORY_KEY = 'da-hanh:mini2d-story:v1';
type StoragePort = Pick<Storage, 'getItem' | 'setItem'>;
interface StoryState {
  progress: MiniStoryProgress;
  chapterId: string;
  storage: 'saved' | 'session';
  select(id: string): void;
  remember(view: MiniStoryView): void;
  decide(id: string, choice: string, result: MiniResult): void;
}
function browserStorage(): StoragePort | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}
/** Independent, bounded local fiction save. Never writes online progression or older save keys. */
export function createMiniStoryStore(storage: StoragePort | null = browserStorage()) {
  let progress = emptyMiniStory(),
    writable = storage !== null;
  try {
    const raw = storage?.getItem(MINI_STORY_KEY);
    if (raw) {
      if (raw.length > 64_000) throw new Error('Oversize story save');
      progress = parseMiniStorySave(JSON.parse(raw));
    }
  } catch {
    writable = false;
  }
  const initial =
    mini2dStory.chapters.find((c) => !progress.completed.includes(c.id)) ??
    mini2dStory.chapters.at(-1)!;
  const persist = (value: MiniStoryProgress) => {
    if (writable)
      try {
        storage!.setItem(MINI_STORY_KEY, JSON.stringify(value));
      } catch {
        writable = false;
      }
    return writable ? ('saved' as const) : ('session' as const);
  };
  return createStore<StoryState>((set, get) => ({
    progress,
    chapterId: initial.id,
    storage: writable ? 'saved' : 'session',
    select(id) {
      if (miniChapterUnlocked(mini2dStory, get().progress, id)) set({ chapterId: id });
    },
    remember(view) {
      const current = get().progress,
        next = rememberMiniStory(mini2dStory, current, view);
      if (next !== current) set({ progress: next, storage: persist(next) });
    },
    decide(id, choice, result) {
      const current = get().progress,
        next = decideMiniStory(mini2dStory, current, id, choice, result);
      if (next !== current) set({ progress: next, storage: persist(next) });
    },
  }));
}
export type MiniStoryStore = ReturnType<typeof createMiniStoryStore>;
