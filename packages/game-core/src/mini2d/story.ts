import type {
  MiniResult,
  MiniStoryCatalog,
  MiniStoryChapter,
  MiniStoryProgress,
  MiniStoryView,
} from '@da-hanh/shared';
import type { MiniRun } from './run.js';
/** Narrative observes real simulation events; it cannot move actors or award cargo. */
export class MiniStoryRun {
  private readonly clues = new Set<string>();
  private readonly radio = new Set<string>();
  private latest: string | null = null;
  constructor(readonly chapter: MiniStoryChapter) {}
  observe(run: Pick<MiniRun, 'elapsed' | 'loot' | 'ghosts' | 'hidden' | 'result'>): void {
    if (run.result) return;
    for (const line of this.chapter.radio) {
      if (this.radio.has(line.id)) continue;
      const triggered =
        line.trigger === 'time'
          ? run.elapsed >= line.at
          : line.trigger === 'hide'
            ? run.hidden
            : run.ghosts.some((g) => g.state !== 'patrol');
      if (triggered) {
        this.radio.add(line.id);
        this.latest = line.id;
      }
    }
    for (const clue of this.chapter.clues) {
      if (
        !this.clues.has(clue.id) &&
        run.loot.some((x) => x.custody === 'bag' && x.definition.kind === clue.relic)
      ) {
        this.clues.add(clue.id);
        this.latest = clue.id;
      }
    }
  }
  snapshot(): MiniStoryView {
    return {
      chapterId: this.chapter.id,
      clues: [...this.clues],
      radio: [...this.radio],
      latest: this.latest,
    };
  }
}
export function emptyMiniStory(): MiniStoryProgress {
  return { version: 1, completed: [], clues: [], radio: [], choices: {} };
}
export function miniChapterUnlocked(
  catalog: MiniStoryCatalog,
  progress: MiniStoryProgress,
  chapterId: string,
): boolean {
  const i = catalog.chapters.findIndex((c) => c.id === chapterId);
  return i >= 0 && catalog.chapters.slice(0, i).every((ch) => progress.completed.includes(ch.id));
}
export function miniStoryCanComplete(chapter: MiniStoryChapter, result: MiniResult): boolean {
  return result.outcome === 'success' && result.items.includes(chapter.requiredRelic);
}
export function rememberMiniStory(
  catalog: MiniStoryCatalog,
  progress: MiniStoryProgress,
  view: MiniStoryView,
): MiniStoryProgress {
  const chapter = catalog.chapters.find((c) => c.id === view.chapterId);
  if (!chapter || !miniChapterUnlocked(catalog, progress, chapter.id)) return progress;
  const allowed = new Set(chapter.clues.map((c) => c.id));
  const clues = [...new Set([...progress.clues, ...view.clues.filter((id) => allowed.has(id))])];
  const radio = [
    ...new Set([
      ...progress.radio,
      ...view.radio.filter((id) => chapter.radio.some((r) => r.id === id)),
    ]),
  ];
  return clues.length === progress.clues.length && radio.length === progress.radio.length
    ? progress
    : { ...progress, clues, radio };
}
export function decideMiniStory(
  catalog: MiniStoryCatalog,
  progress: MiniStoryProgress,
  chapterId: string,
  choiceId: string,
  result: MiniResult,
): MiniStoryProgress {
  const chapter = catalog.chapters.find((c) => c.id === chapterId);
  if (
    !chapter ||
    !miniChapterUnlocked(catalog, progress, chapterId) ||
    !miniStoryCanComplete(chapter, result) ||
    !chapter.choices.some((c) => c.id === choiceId)
  )
    return progress;
  if (progress.completed.includes(chapterId) && progress.choices[chapterId] === choiceId)
    return progress;
  return {
    ...progress,
    completed: catalog.chapters
      .filter((c) => c.id === chapterId || progress.completed.includes(c.id))
      .map((c) => c.id),
    choices: { ...progress.choices, [chapterId]: choiceId },
  };
}
export function miniStoryFinale(
  catalog: MiniStoryCatalog,
  progress: MiniStoryProgress,
): 'home' | 'waiting' | 'sealed' | null {
  const last = catalog.chapters.at(-1)!;
  if (!progress.completed.includes(last.id)) return null;
  if (progress.choices[last.id] === last.choices[1]!.id) return 'sealed';
  return catalog.chapters.every((ch) => ch.clues.every((c) => progress.clues.includes(c.id)))
    ? 'home'
    : 'waiting';
}
