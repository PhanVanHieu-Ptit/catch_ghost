import { createStore } from 'zustand/vanilla';
import { CharacterAuthority } from '@da-hanh/game-core';
import { characterCatalog, parseCharacterProfile } from '@da-hanh/content';
import { characterActionSchema } from '@da-hanh/protocol';
import type { CharacterAction, CharacterError, CharacterProfile } from '@da-hanh/shared';

export const CHARACTER_SAVE_KEY = 'da-hanh.characters.v1';
export const SOLO_CHARACTER_ID = 'solo-investigator';
interface StoragePort {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
interface CharacterView {
  profile: CharacterProfile;
  corrupt: boolean;
  unsaved: boolean;
  locked: boolean;
  error: CharacterError | null;
}
/** Local solo save only. A corrupt/incompatible value stays untouched until explicit reset or valid import. */
export class LocalCharacterProgression {
  readonly authority = new CharacterAuthority(characterCatalog);
  readonly store = createStore<CharacterView>(() => ({
    profile: this.authority.player(SOLO_CHARACTER_ID).snapshot(),
    corrupt: false,
    unsaved: false,
    locked: false,
    error: null,
  }));
  private savedRevision = -1;
  constructor(private readonly storage?: StoragePort) {
    try {
      const raw = storage?.getItem(CHARACTER_SAVE_KEY);
      if (raw !== null && raw !== undefined) {
        this.authority.player(SOLO_CHARACTER_ID).restore(parseCharacterProfile(JSON.parse(raw)));
        this.savedRevision = this.authority.player(SOLO_CHARACTER_ID).snapshot().revision;
      }
      this.store.setState({ profile: this.authority.player(SOLO_CHARACTER_ID).snapshot() });
    } catch {
      this.store.setState({ corrupt: true });
    }
  }
  command(action: CharacterAction): void {
    const v = this.store.getState();
    if (v.corrupt) return;
    const parsed = characterActionSchema.safeParse(action);
    const error = parsed.success
      ? this.authority.player(SOLO_CHARACTER_ID).command(parsed.data, !v.locked)
      : 'invalid';
    this.store.setState({ error });
    if (!error) this.publish();
  }
  publish(): void {
    const profile = this.authority.player(SOLO_CHARACTER_ID).snapshot();
    this.store.setState({ profile });
    if (this.store.getState().corrupt || profile.revision === this.savedRevision) return;
    try {
      if (!this.storage) throw new Error('Storage unavailable');
      this.storage.setItem(CHARACTER_SAVE_KEY, JSON.stringify(profile));
      this.savedRevision = profile.revision;
      this.store.setState({ unsaved: false });
    } catch {
      this.store.setState({ unsaved: true });
    }
  }
  lock(locked: boolean): void {
    this.store.setState({ locked });
  }
  export(): string {
    return JSON.stringify(this.store.getState().profile, null, 2);
  }
  import(raw: string): boolean {
    if (this.store.getState().locked) return false;
    try {
      const profile = parseCharacterProfile(JSON.parse(raw));
      this.authority.player(SOLO_CHARACTER_ID).restore(profile);
      this.savedRevision = -1;
      this.store.setState({ corrupt: false, error: null });
      this.publish();
      return true;
    } catch {
      return false;
    }
  }
  reset(): void {
    if (this.store.getState().locked) return;
    const fresh = new CharacterAuthority(characterCatalog).player(SOLO_CHARACTER_ID).snapshot();
    this.authority.player(SOLO_CHARACTER_ID).restore(fresh);
    this.savedRevision = -1;
    this.store.setState({ corrupt: false, error: null });
    this.publish();
  }
}
let storage: StoragePort | undefined;
try {
  storage = globalThis.localStorage;
} catch {
  /* Visible unsaved state, no silent success. */
}
export const localCharacters = new LocalCharacterProgression(storage);
