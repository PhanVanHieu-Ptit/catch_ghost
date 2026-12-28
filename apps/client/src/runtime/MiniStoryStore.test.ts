import { describe, it, expect } from 'vitest';
import { createMiniStoryStore, MINI_STORY_KEY } from './MiniStoryStore.js';
import { mini2dStory } from '@da-hanh/content';
import type { MiniResult } from '@da-hanh/shared';
const result: MiniResult = {
  outcome: 'success',
  seed: 'story-test',
  seconds: 50,
  value: 105,
  items: ['bell', 'ticket', 'cup'],
};
describe('local mini-game fiction save', () => {
  it('restores remembered clues/choices and starts at the next unlocked file without touching older saves', () => {
    const writes = new Map<string, string>();
    const storage = {
      getItem: (k: string) => writes.get(k) ?? null,
      setItem: (k: string, v: string) => {
        writes.set(k, v);
      },
    };
    writes.set('older-save', 'unchanged');
    const store = createMiniStoryStore(storage),
      first = mini2dStory.chapters[0]!;
    store.getState().select('last-shift');
    expect(store.getState().chapterId).toBe(first.id);
    store.getState().remember({
      chapterId: first.id,
      clues: [first.clues[0]!.id, 'invented'],
      radio: [first.radio[0]!.id],
      latest: null,
    });
    store.getState().decide(first.id, first.choices[0]!.id, result);
    const restored = createMiniStoryStore(storage).getState();
    expect(restored.chapterId).toBe(mini2dStory.chapters[1]!.id);
    expect(restored.progress.clues).toHaveLength(1);
    expect(restored.progress.radio).toHaveLength(1);
    expect(restored.progress.choices[first.id]).toBe(first.choices[0]!.id);
    expect(writes.get('older-save')).toBe('unchanged');
    expect([...writes.keys()]).toEqual(['older-save', MINI_STORY_KEY]);
  });
  it('keeps gameplay and memory working without storage and preserves incompatible data', () => {
    const first = mini2dStory.chapters[0]!;
    let writes = 0;
    for (const storage of [
      null,
      {
        getItem: () => '{broken',
        setItem: () => {
          writes++;
        },
      },
      {
        getItem: () => JSON.stringify({ version: 99 }),
        setItem: () => {
          writes++;
        },
      },
      {
        getItem: () => null,
        setItem: () => {
          throw new Error('quota');
        },
      },
    ]) {
      const store = createMiniStoryStore(storage);
      store.getState().decide(first.id, first.choices[0]!.id, result);
      expect(store.getState().progress.completed).toEqual([first.id]);
      expect(store.getState().storage).toBe('session');
    }
    expect(writes).toBe(0);
  });
});
