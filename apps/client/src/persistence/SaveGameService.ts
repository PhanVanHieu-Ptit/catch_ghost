import {
  economyCatalog,
  parseSaveGame,
  SaveMigration,
  UnsupportedSaveVersionError,
} from '@da-hanh/content';
import { createSaveGame, EconomyFailure } from '@da-hanh/game-core';
import type { SaveGame } from '@da-hanh/shared';

export interface SaveSlots {
  main: string | null;
  backup: string | null;
  quarantine: string | null;
}
export function parseSaveSlots(input: unknown): SaveSlots {
  if (
    typeof input !== 'object' ||
    input === null ||
    Object.keys(input).length !== 3 ||
    !['main', 'backup', 'quarantine'].every(
      (key) =>
        Object.hasOwn(input, key) &&
        (typeof (input as Record<string, unknown>)[key] === 'string' ||
          (input as Record<string, unknown>)[key] === null),
    )
  )
    throw new EconomyFailure('corrupt');
  return input as SaveSlots;
}
/** update must run synchronously inside the storage transaction. */
export interface SaveStore {
  transact(update: (slots: SaveSlots) => SaveSlots): Promise<SaveSlots>;
}
export interface SaveResult {
  save: SaveGame;
  recovered: boolean;
}
export class SaveGameService {
  constructor(private readonly storage: SaveStore) {}
  async update(change: (save: SaveGame) => SaveGame = (s) => s): Promise<SaveResult> {
    let result: SaveResult | undefined;
    await this.storage.transact((slots) => {
      let save: SaveGame,
        recovered = false;
      const next = { ...slots };
      if (slots.main === null && slots.backup === null) save = createSaveGame(economyCatalog);
      else {
        try {
          save = SaveMigration.migrate(JSON.parse(slots.main ?? 'null'));
        } catch (error) {
          if (error instanceof UnsupportedSaveVersionError) throw error;
          if (!slots.backup) throw new EconomyFailure('corrupt');
          try {
            save = SaveMigration.migrate(JSON.parse(slots.backup));
          } catch (error) {
            if (error instanceof UnsupportedSaveVersionError) throw error;
            throw new EconomyFailure('corrupt');
          }
          recovered = true;
          next.quarantine = slots.main;
        }
      }
      const raw = JSON.stringify(parseSaveGame(change(save)));
      if (raw !== slots.main) {
        next.backup = recovered ? slots.backup : (slots.main ?? raw);
        next.main = raw;
      }
      result = { save: parseSaveGame(JSON.parse(raw)), recovered };
      return next;
    });
    if (!result) throw new EconomyFailure('storage');
    return result;
  }
  async restore(raw: string): Promise<SaveResult> {
    const input: unknown = JSON.parse(raw);
    const bundle = typeof input === 'object' && input !== null && 'main' in input;
    let save: SaveGame;
    if (bundle) {
      const slots = parseSaveSlots(input);
      try {
        save = SaveMigration.migrate(JSON.parse(slots.main ?? 'null'));
      } catch (error) {
        if (error instanceof UnsupportedSaveVersionError) throw error;
        save = SaveMigration.migrate(JSON.parse(slots.backup ?? 'null'));
      }
    } else save = SaveMigration.migrate(input);
    await this.storage.transact((s) => {
      let backup = s.main;
      try {
        SaveMigration.migrate(JSON.parse(backup ?? 'null'));
      } catch (error) {
        if (error instanceof UnsupportedSaveVersionError) throw error;
        backup = JSON.stringify(save);
      }
      return { main: JSON.stringify(save), backup, quarantine: s.main };
    });
    return { save, recovered: false };
  }
  async exportBackup(): Promise<SaveSlots> {
    return this.storage.transact((s) => s);
  }
}
