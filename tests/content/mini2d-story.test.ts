import { describe, it, expect } from 'vitest';
import {
  mini2dStory,
  mini2dStorySchema,
  mini2dStorySaveSchema,
  mini2dConfig,
} from '../../packages/content/src/index.js';
import {
  MiniRun,
  MiniStoryRun,
  emptyMiniStory,
  miniChapterUnlocked,
  rememberMiniStory,
  decideMiniStory,
  miniStoryFinale,
} from '../../packages/game-core/src/index.js';
import type { MiniResult, MiniStoryProgress } from '../../packages/shared/src/index.js';
const result: MiniResult = {
  outcome: 'success',
  seed: 'story-test',
  seconds: 50,
  value: 105,
  items: ['bell', 'ticket', 'cup'],
};
const first = mini2dStory.chapters[0]!;
describe('Station Zero story', () => {
  it('validates localized content, speaker references and unique memories', () => {
    expect(mini2dStory.chapters).toHaveLength(6);
    expect(mini2dStory.chapters.flatMap((c) => c.clues)).toHaveLength(18);
    expect(mini2dStorySchema.safeParse({ ...mini2dStory, cast: [] }).success).toBe(false);
    const wrong = structuredClone(mini2dStory);
    const [a, b, ...rest] = wrong.chapters;
    expect(
      mini2dStorySchema.safeParse({ ...wrong, chapters: [a, { ...b, id: a!.id }, ...rest] })
        .success,
    ).toBe(false);
    expect(
      mini2dStorySchema.safeParse({
        ...wrong,
        chapters: [
          { ...a, briefing: [{ speaker: 'unknown', text: { vi: 'test', en: 'test' } }] },
          ...wrong.chapters.slice(1),
        ],
      }).success,
    ).toBe(false);
  });
  it('discovers from real pickup, de-duplicates repeated relics, and keeps timed/alert/hide lines once', () => {
    const run = new MiniRun(mini2dConfig, 'story'),
      story = new MiniStoryRun(first);
    const item = run.loot.find((x) => x.definition.kind === 'ticket')!;
    run.position = { ...item.position };
    run.interact();
    story.observe(run);
    expect(story.snapshot().clues).toEqual(['signal-ticket']);
    run.drop();
    run.interact();
    story.observe(run);
    expect(story.snapshot().clues).toHaveLength(1);
    run.elapsed = 100;
    run.ghosts[0]!.state = 'alert';
    story.observe(run);
    story.observe(run);
    expect(story.snapshot().radio).toHaveLength(3);
    run.finish('caught');
    const memory = rememberMiniStory(mini2dStory, emptyMiniStory(), story.snapshot());
    expect(memory.clues).toEqual(['signal-ticket']);
    expect(memory.radio).toHaveLength(3);
    expect(memory.completed).toEqual([]);
    const chapter = mini2dStory.chapters[1]!,
      hiding = new MiniStoryRun(chapter);
    const hiddenRun = new MiniRun(mini2dConfig, 'hide');
    hiddenRun.hidden = true;
    hiding.observe(hiddenRun);
    expect(hiding.snapshot().radio).toContain('return-ticket-hide');
  });
  it('cannot unlock chapters from a loss, early return, missing evidence, invalid choice or locked case', () => {
    const p = emptyMiniStory(),
      choice = first.choices[0]!.id;
    for (const r of [
      { ...result, outcome: 'caught' as const },
      { ...result, outcome: 'withdrawn' as const },
      { ...result, items: ['bell', 'bell', 'cup'] as const },
    ])
      expect(decideMiniStory(mini2dStory, p, first.id, choice, r)).toBe(p);
    expect(decideMiniStory(mini2dStory, p, first.id, 'bad', result)).toBe(p);
    expect(
      decideMiniStory(
        mini2dStory,
        p,
        mini2dStory.chapters[1]!.id,
        mini2dStory.chapters[1]!.choices[0]!.id,
        result,
      ),
    ).toBe(p);
    expect(miniChapterUnlocked(mini2dStory, p, 'does-not-exist')).toBe(false);
    expect(
      rememberMiniStory(mini2dStory, p, {
        chapterId: 'last-shift',
        clues: ['last-shift-bell'],
        radio: [],
        latest: null,
      }),
    ).toBe(p);
  });
  it('plays all six files in order, preserves custody rules, saves choices and supports all three endings', () => {
    let progress: MiniStoryProgress = emptyMiniStory();
    for (const chapter of mini2dStory.chapters) {
      expect(miniChapterUnlocked(mini2dStory, progress, chapter.id)).toBe(true);
      const run = new MiniRun(
          { ...mini2dConfig, ghosts: mini2dConfig.ghosts.map((g) => ({ ...g, wake: 999 })) },
          chapter.id,
          undefined,
          chapter,
        ),
        story = new MiniStoryRun(chapter);
      for (const kind of ['cup', 'ticket', 'bell'] as const) {
        run.position = { ...run.loot.find((i) => i.definition.kind === kind)!.position };
        run.interact();
        story.observe(run);
      }
      run.position = { ...chapter.operation.position };
      run.interact();
      for (let i = 0; i < Math.ceil(chapter.operation.seconds * 30) + 1; i++)
        run.step(1 / 30, { x: 0, y: 0, sprint: false, interact: false, light: false, drop: false });
      expect(run.linked).toBe(true);
      run.position = { ...run.config.map.exit };
      run.interact();
      for (let i = 0; i < 60; i++)
        run.step(1 / 30, { x: 0, y: 0, sprint: false, interact: false, light: false, drop: false });
      expect(run.result?.outcome).toBe('success');
      progress = rememberMiniStory(mini2dStory, progress, story.snapshot());
      progress = decideMiniStory(
        mini2dStory,
        progress,
        chapter.id,
        chapter.choices[0]!.id,
        run.result!,
      );
      expect(mini2dStorySaveSchema.safeParse(progress).success).toBe(true);
    }
    expect(progress.clues).toHaveLength(18);
    expect(progress.completed).toHaveLength(6);
    expect(miniStoryFinale(mini2dStory, progress)).toBe('home');
    expect(miniStoryFinale(mini2dStory, { ...progress, clues: progress.clues.slice(1) })).toBe(
      'waiting',
    );
    const last = mini2dStory.chapters.at(-1)!;
    const changed = decideMiniStory(mini2dStory, progress, last.id, last.choices[1]!.id, result);
    expect(miniStoryFinale(mini2dStory, changed)).toBe('sealed');
    expect(decideMiniStory(mini2dStory, changed, last.id, last.choices[1]!.id, result)).toBe(
      changed,
    );
    expect(
      mini2dStorySaveSchema.safeParse({ ...progress, completed: ['last-shift'] }).success,
    ).toBe(false);
    expect(mini2dStorySaveSchema.safeParse({ ...progress, clues: ['invented'] }).success).toBe(
      false,
    );
    expect(mini2dStorySaveSchema.safeParse({ ...progress, radio: ['invented'] }).success).toBe(
      false,
    );
  });
});
