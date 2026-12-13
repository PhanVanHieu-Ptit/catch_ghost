import { expect, it } from 'vitest';
import { STORY_SAVE_KEY, LocalStoryController } from './StoryController.js';
it('persists a dialogue cursor, skips without progress and restores the transcript after reload', () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  };
  const first = new LocalStoryController(storage);
  first.begin('chapter-01-mission-1');
  first.openDialogue('chapter-01-dialogue');
  first.next();
  const second = new LocalStoryController(storage);
  expect(second.progression.dialogue.current()?.line).toBe(1);
  second.skip();
  const third = new LocalStoryController(storage);
  expect(third.progression.dialogue.current()).toBeNull();
  expect(third.store.getState().save.completedMissions).toEqual([]);
  expect(third.store.getState().save.readEntries).toContain('chapter-01-dialogue');
  expect(third.import(first.export())).toBe(true);
  expect(third.progression.dialogue.current()?.line).toBe(1);
  expect(values.has(STORY_SAVE_KEY)).toBe(true);
});
it('preserves corrupt saves, rejects incompatible imports and reports write failure until retry', () => {
  let raw = '{broken',
    blocked = true;
  const storage = {
    getItem: () => raw,
    setItem: (_key: string, value: string) => {
      if (blocked) throw new Error('quota');
      raw = value;
    },
  };
  const controller = new LocalStoryController(storage);
  expect(controller.store.getState().corrupt).toBe(true);
  expect(controller.begin('chapter-01-mission-1')).toBe(false);
  expect(raw).toBe('{broken');
  expect(controller.import('{}')).toBe(false);
  const fresh = new LocalStoryController();
  expect(controller.import(fresh.export())).toBe(true);
  expect(controller.store.getState().unsaved).toBe(true);
  expect(raw).toBe('{broken');
  blocked = false;
  controller.publish();
  expect(controller.store.getState().unsaved).toBe(false);
  expect(new LocalStoryController(storage).store.getState().corrupt).toBe(false);
});
