import { createStore } from 'zustand/vanilla';
import { parseStorySave, storyCatalog } from '@da-hanh/content';
import { GameModeRegistry, StoryProgression } from '@da-hanh/game-core';
import type { MissionManifest, StorySave } from '@da-hanh/shared';
export const STORY_SAVE_KEY = 'da-hanh.story.v1';
export const gameModes = new GameModeRegistry(storyCatalog);
interface StoragePort {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
export class LocalStoryController {
  progression = new StoryProgression(storyCatalog);
  readonly store = createStore<{ save: StorySave; corrupt: boolean; unsaved: boolean }>(() => ({
    save: this.progression.snapshot(),
    corrupt: false,
    unsaved: false,
  }));
  private saved = '';
  constructor(private readonly storage?: StoragePort) {
    try {
      const raw = storage?.getItem(STORY_SAVE_KEY);
      if (raw !== null && raw !== undefined) {
        this.progression = new StoryProgression(storyCatalog, parseStorySave(JSON.parse(raw)));
        this.saved = JSON.stringify(this.progression.snapshot());
      }
      this.store.setState({ save: this.progression.snapshot() });
    } catch {
      this.store.setState({ corrupt: true });
    }
  }
  begin(missionId: string): boolean {
    if (this.store.getState().corrupt || !this.progression.canPlay(missionId)) return false;
    this.progression.begin(missionId);
    this.publish();
    return true;
  }
  settle(manifest: MissionManifest, actorId: string): void {
    if (!this.store.getState().corrupt && this.progression.settle(manifest, actorId))
      this.publish();
  }
  read(id: string): void {
    if (!this.store.getState().corrupt) {
      this.progression.archive.read(id);
      this.publish();
    }
  }
  openDialogue(id: string): void {
    if (!this.store.getState().corrupt) {
      this.progression.dialogue.open(id);
      this.publish();
    }
  }
  next(): void {
    if (!this.store.getState().corrupt) {
      this.progression.dialogue.next();
      this.publish();
    }
  }
  skip(): void {
    if (!this.store.getState().corrupt) {
      this.progression.dialogue.skip();
      this.publish();
    }
  }
  publish(): void {
    if (this.store.getState().corrupt) return;
    const save = this.progression.snapshot(),
      raw = JSON.stringify(save);
    if (raw === this.saved) return;
    this.store.setState({ save });
    try {
      if (!this.storage) throw new Error('Storage unavailable');
      this.storage.setItem(STORY_SAVE_KEY, raw);
      this.saved = raw;
      this.store.setState({ unsaved: false });
    } catch {
      this.store.setState({ unsaved: true });
    }
  }
  export(): string {
    return JSON.stringify(this.progression.snapshot(), null, 2);
  }
  import(raw: string): boolean {
    try {
      const save = parseStorySave(JSON.parse(raw));
      this.progression = new StoryProgression(storyCatalog, save);
      this.saved = '';
      this.store.setState({ corrupt: false });
      this.publish();
      return true;
    } catch {
      return false;
    }
  }
}
let storage: StoragePort | undefined;
try {
  storage = globalThis.localStorage;
} catch {
  /* Visible storage status in UI. */
}
export const localStory = new LocalStoryController(storage);
