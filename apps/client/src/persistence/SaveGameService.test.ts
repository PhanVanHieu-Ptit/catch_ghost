import { describe, expect, it } from 'vitest';
import { economyCatalog, parseSaveGame } from '@da-hanh/content';
import { createSaveGame, MapRandom } from '@da-hanh/game-core';
import { SaveGameService, type SaveSlots, type SaveStore } from './SaveGameService.js';

class TransactionStore implements SaveStore {
  slots: SaveSlots;
  constructor(main: string | null, backup: string | null) {
    this.slots = { main, backup, quarantine: 'previous quarantine' };
  }
  async transact(update: (slots: SaveSlots) => SaveSlots): Promise<SaveSlots> {
    const next = update(structuredClone(this.slots));
    this.slots = structuredClone(next);
    return next;
  }
}

const current = () => JSON.stringify(createSaveGame(economyCatalog));
const incompatible = [
  { schemaVersion: 3 },
  { schemaVersion: 99 },
  { contentVersion: 'economy-future' },
];

describe('save compatibility and atomic recovery', () => {
  for (const patch of incompatible) {
    const label = JSON.stringify(patch);
    it(`preserves an incompatible main save instead of rolling back to backup: ${label}`, async () => {
      const main = JSON.stringify({ ...JSON.parse(current()), ...patch });
      const store = new TransactionStore(main, current());
      const before = structuredClone(store.slots);
      await expect(new SaveGameService(store).update()).rejects.toThrow();
      expect(store.slots).toEqual(before);
    });
    it(`rejects an incompatible imported bundle without replacing current data: ${label}`, async () => {
      const store = new TransactionStore(current(), current());
      const before = structuredClone(store.slots);
      const bundle = {
        main: JSON.stringify({ ...JSON.parse(current()), ...patch }),
        backup: current(),
        quarantine: null,
      };
      await expect(new SaveGameService(store).restore(JSON.stringify(bundle))).rejects.toThrow();
      expect(store.slots).toEqual(before);
    });
  }

  it('replays seeded v1 migrations without granting starter funds or migrating twice', async () => {
    const seed = 'qa-save-migration-2042';
    const random = new MapRandom(
      { value: seed, algorithmVersion: 1, kitId: 'qa-save', kitVersion: '1' },
      'wallets',
    );
    for (let i = 0; i < 64; i++) {
      const wallet = {
        credits: Math.floor(random.next() * economyCatalog.maxBalance),
        research: Math.floor(random.next() * economyCatalog.maxBalance),
        materials: Math.floor(random.next() * economyCatalog.maxBalance),
      };
      const legacy = JSON.stringify({
        schemaVersion: 1,
        contentVersion: economyCatalog.version,
        revision: 0,
        ...wallet,
      });
      const store = new TransactionStore(legacy, null);
      const service = new SaveGameService(store);
      const migrated = await service.update();
      expect(migrated.save.economy.wallet, `${seed}/${i}`).toEqual({ ...wallet, fragments: 0 });
      expect(migrated.save.economy.ledger).toHaveLength(1);
      expect(store.slots.backup).toBe(legacy);
      const committed = structuredClone(store.slots);
      expect((await service.update()).save).toEqual(migrated.save);
      expect(store.slots).toEqual(committed);
      expect(parseSaveGame(migrated.save)).toEqual(migrated.save);
    }
  });

  it('rolls back all slots when a change is invalid after recovering a damaged main', async () => {
    const store = new TransactionStore('{damaged', current());
    const before = structuredClone(store.slots);
    await expect(
      new SaveGameService(store).update((save) => ({ ...save, revision: 100 })),
    ).rejects.toThrow();
    expect(store.slots).toEqual(before);
  });

  it('recovers a damaged main from an imported bundle while retaining the current save as backup', async () => {
    const store = new TransactionStore(current(), null);
    const before = store.slots.main;
    const result = await new SaveGameService(store).restore(
      JSON.stringify({ main: '{damaged', backup: current(), quarantine: null }),
    );
    expect(result.save).toEqual(JSON.parse(current()));
    expect(store.slots.backup).toBe(before);
    expect(store.slots.quarantine).toBe(before);
  });
});
