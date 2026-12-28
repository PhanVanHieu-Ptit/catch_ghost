import type { MiniPoint, MiniRelicKind } from './mini2d.js';
export interface MiniStoryText {
  readonly vi: string;
  readonly en: string;
}
export interface MiniStoryLine {
  readonly speaker: string;
  readonly text: MiniStoryText;
}
export interface MiniStoryChapter {
  readonly id: string;
  readonly title: MiniStoryText;
  readonly hook: MiniStoryText;
  readonly briefing: readonly MiniStoryLine[];
  readonly requiredRelic: MiniRelicKind;
  readonly operation: {
    readonly position: MiniPoint;
    readonly seconds: number;
    readonly escapeSeconds: number;
    readonly warningSeconds: number;
    readonly chaseSpeedFactor: number;
    readonly title: MiniStoryText;
    readonly objective: MiniStoryText;
    readonly transmission: MiniStoryText;
    readonly response: MiniStoryText;
  };
  readonly clues: readonly {
    readonly id: string;
    readonly relic: MiniRelicKind;
    readonly title: MiniStoryText;
    readonly text: MiniStoryText;
  }[];
  readonly radio: readonly (MiniStoryLine & {
    readonly id: string;
    readonly trigger: 'time' | 'alert' | 'hide';
    readonly at: number;
  })[];
  readonly debrief: MiniStoryText;
  readonly setback: MiniStoryText;
  readonly choices: readonly {
    readonly id: string;
    readonly label: MiniStoryText;
    readonly consequence: MiniStoryText;
  }[];
}
export interface MiniStoryCatalog {
  readonly version: string;
  readonly cast: readonly {
    readonly id: string;
    readonly name: MiniStoryText;
    readonly role: MiniStoryText;
  }[];
  readonly chapters: readonly MiniStoryChapter[];
  readonly finales: readonly {
    readonly id: 'home' | 'waiting' | 'sealed';
    readonly title: MiniStoryText;
    readonly text: MiniStoryText;
  }[];
}
export interface MiniStoryProgress {
  readonly version: 1;
  readonly completed: readonly string[];
  readonly clues: readonly string[];
  readonly radio: readonly string[];
  readonly choices: Readonly<Record<string, string>>;
}
export interface MiniStoryView {
  readonly chapterId: string;
  readonly clues: readonly string[];
  readonly radio: readonly string[];
  readonly latest: string | null;
}
