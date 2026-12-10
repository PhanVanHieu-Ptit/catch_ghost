import { describe, expect, it } from 'vitest';
import { economyCatalog, missionCatalog, parseSaveGame, SaveMigration } from '@da-hanh/content';
import {
  createSaveGame,
  CurrencyLedger,
  ResourceTransactions,
  RewardCalculator,
  zeroResources,
} from '@da-hanh/game-core';
import type { EconomyCommand, MissionManifest, SaveGame } from '@da-hanh/shared';
import { SaveGameService, type SaveSlots, type SaveStore } from '../persistence/SaveGameService.js';
import { LocalEconomyController } from './EconomyController.js';

const tx = new ResourceTransactions(economyCatalog);
function command(s: SaveGame, action: EconomyCommand['action'], id = 'purchase'): EconomyCommand {
  return { id, expectedRevision: s.revision, action };
}
function manifest(patch: Partial<MissionManifest> = {}): MissionManifest {
  return {
    missionId: 'mission-1',
    definitionId: 'collection',
    contentVersion: missionCatalog.version,
    outcome: 'Success',
    reason: 'launch',
    at: 60,
    training: false,
    difficulty: 1,
    rules: missionCatalog.rules,
    cargo: [
      {
        id: 'bell',
        kind: 'artifact',
        value: 80,
        special: false,
        speciesId: null,
        nodeId: 'entry',
        custody: 'extracted',
        owner: null,
        deliveredAt: 40,
        contributors: ['a'],
      },
      {
        id: 'spirit',
        kind: 'spirit',
        value: 0,
        special: false,
        speciesId: 'ma-chuong',
        nodeId: 'entry',
        custody: 'extracted',
        owner: null,
        deliveredAt: 40,
        contributors: ['a'],
      },
    ],
    objectives: [],
    players: [{ id: 'a', status: 'Extracted', discoveries: ['survey/archive'] }],
    returned: 1,
    ...patch,
  };
}
class MemoryStore implements SaveStore {
  slots: SaveSlots = { main: null, backup: null, quarantine: null };
  fail = false;
  private queue: Promise<unknown> = Promise.resolve();
  transact(update: (s: SaveSlots) => SaveSlots): Promise<SaveSlots> {
    const work = this.queue.then(() => {
      const next = update({ ...this.slots });
      if (this.fail) throw new Error('disk full');
      this.slots = next;
      return next;
    });
    this.queue = work.catch(() => undefined);
    return work;
  }
}
describe('economy transactions', () => {
  it('debits exactly once on retry and rejects ID reuse with a different payload', () => {
    const s = createSaveGame(economyCatalog),
      cmd = command(s, { type: 'buy', id: 'field-cell', quantity: 2 });
    const next = tx.command(s, cmd);
    expect(next.economy.wallet.credits).toBe(20);
    expect(next.economy.stock['field-cell']).toBe(2);
    expect(tx.command(next, cmd)).toBe(next);
    expect(() =>
      tx.command(next, { ...cmd, action: { type: 'buy', id: 'field-cell', quantity: 1 } }),
    ).toThrow('duplicate');
    expect(s.economy.stock).toEqual({});
    expect(parseSaveGame(next)).toEqual(next);
  });
  it('rejects insufficient funds, invalid products, quantities, stale requests and stock overflow without partial writes', () => {
    const s = createSaveGame(economyCatalog),
      before = structuredClone(s);
    for (const quantity of [-1, 0, 0.5, NaN, Infinity, 100])
      expect(() => tx.command(s, command(s, { type: 'buy', id: 'field-cell', quantity }))).toThrow(
        'invalid',
      );
    expect(() => tx.command(s, command(s, { type: 'buy', id: 'missing', quantity: 1 }))).toThrow(
      'invalid',
    );
    expect(() => tx.command(s, command(s, { type: 'buy', id: 'field-cell', quantity: 4 }))).toThrow(
      'funds',
    );
    expect(() =>
      tx.command(s, {
        ...command(s, { type: 'buy', id: 'field-cell', quantity: 1 }),
        expectedRevision: 0,
      }),
    ).toThrow('stale');
    s.economy.stock['field-cell'] = 999;
    expect(() =>
      tx.command(s, command(s, { type: 'craft', id: 'field-cell', quantity: 1 })),
    ).toThrow('capacity');
    delete s.economy.stock['field-cell'];
    expect(s).toEqual(before);
  });
  it('crafts atomically across currencies and ingredients, caps upgrades and requires owned collections', () => {
    let s = tx.reward(createSaveGame(economyCatalog), manifest(), 'a');
    s = tx.command(s, command(s, { type: 'craft', id: 'field-cell', quantity: 1 }, 'cell'));
    const before = structuredClone(s);
    expect(() =>
      tx.command(s, command(s, { type: 'craft', id: 'archive-plaque', quantity: 2 })),
    ).toThrow('funds');
    expect(s).toEqual(before);
    s = tx.command(s, command(s, { type: 'craft', id: 'archive-plaque', quantity: 1 }, 'plaque'));
    expect(s.economy.stock['field-cell']).toBe(0);
    expect(s.economy.stock['archive-plaque']).toBe(1);
    expect(s.economy.wallet.fragments).toBe(0);
    s = tx.command(s, command(s, { type: 'display', id: 'bell' }, 'display'));
    expect(s.economy.display).toBe('bell');
    expect(() => tx.command(s, command(s, { type: 'display', id: 'special-case' }))).toThrow(
      'invalid',
    );
    s.economy.upgrades['archive-light'] = 3;
    expect(() => tx.command(s, command(s, { type: 'upgrade', id: 'archive-light' }))).toThrow(
      'max',
    );
  });
  it('grants resources, unique collections and evidence once per settled mission; repeats remain productive without repeating evidence', () => {
    const m = manifest(),
      s = tx.reward(createSaveGame(economyCatalog), m, 'a');
    expect(s.economy.wallet.fragments).toBe(1);
    expect(s.economy.wallet.materials).toBe(8);
    expect(s.economy.collections).toEqual(['bell']);
    expect(s.economy.paidDiscoveries).toEqual(['survey/archive']);
    expect(tx.reward(s, m, 'a')).toBe(s);
    expect(() => tx.reward(s, { ...m, difficulty: 2 }, 'a')).toThrow('duplicate');
    const next = tx.reward(s, { ...m, missionId: 'mission-2' }, 'a');
    expect(next.economy.wallet.research - s.economy.wallet.research).toBe(m.rules.captureResearch);
    expect(next.economy.collections).toEqual(['bell']);
  });
  it('training and technical abort grant nothing; loss keeps only complete units under failure evidence cap', () => {
    for (const patch of [{ training: true }, { outcome: 'SystemAbort' as const }]) {
      const s = tx.reward(createSaveGame(economyCatalog), manifest(patch), 'a');
      expect(s.economy.wallet).toEqual(economyCatalog.starter);
      expect(s.economy.paidDiscoveries).toEqual([]);
      expect(s.economy.collections).toEqual([]);
    }
    const m = manifest({
      outcome: 'Lost',
      cargo: [],
      players: [{ id: 'a', status: 'Lost', discoveries: ['c', 'b', 'a'] }],
      rules: { ...missionCatalog.rules, discoveryResearch: 5, failureResearchCap: 7 },
    });
    const result = RewardCalculator.mission(m, 'a');
    expect(result.reward.credits).toBe(0);
    expect(result.reward.research).toBe(5);
    expect(result.paid).toEqual(['a']);
  });
  it('rejects resource underflow and overflow including unsafe integers', () => {
    const zero = zeroResources();
    expect(() => CurrencyLedger.apply(zero, { ...zero, credits: -1 }, 1000)).toThrow('funds');
    expect(() => CurrencyLedger.apply(zero, { ...zero, materials: 1001 }, 1000)).toThrow(
      'capacity',
    );
    expect(() =>
      CurrencyLedger.apply(zero, { ...zero, research: Number.MAX_SAFE_INTEGER + 1 }, 1e9),
    ).toThrow('invalid');
  });
});
describe('save service', () => {
  it('restores progression after reload and resolves concurrent tab writes without losing updates', async () => {
    const storage = new MemoryStore(),
      a = new SaveGameService(storage),
      b = new SaveGameService(storage);
    const initial = (await a.update()).save;
    const cmd = command(initial, { type: 'buy', id: 'field-cell', quantity: 1 });
    const results = await Promise.allSettled([
      a.update((s) => tx.command(s, cmd)),
      b.update((s) => tx.command(s, { ...cmd, id: 'other' })),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const fresh = (await new SaveGameService(storage).update()).save;
    expect(fresh.economy.stock['field-cell']).toBe(1);
    expect(fresh.economy.wallet.credits).toBe(40);
  });
  it('rolls back a storage failure and rewards succeed exactly once after retry', async () => {
    const storage = new MemoryStore(),
      service = new SaveGameService(storage),
      m = manifest();
    await service.update();
    const before = { ...storage.slots };
    storage.fail = true;
    await expect(service.update((s) => tx.reward(s, m, 'a'))).rejects.toThrow('disk full');
    expect(storage.slots).toEqual(before);
    storage.fail = false;
    const r = await service.update((s) => tx.reward(s, m, 'a'));
    expect((await service.update((s) => tx.reward(s, m, 'a'))).save).toEqual(r.save);
  });
  it('backs up before migration, recovers corruption without deleting originals, rejects both-invalid and future saves', async () => {
    const storage = new MemoryStore(),
      service = new SaveGameService(storage);
    const legacy = JSON.stringify({
      schemaVersion: 1,
      contentVersion: economyCatalog.version,
      revision: 0,
      credits: 13,
      research: 2,
      materials: 3,
    });
    storage.slots.main = legacy;
    const migrated = await service.update();
    expect(migrated.save.schemaVersion).toBe(2);
    expect(migrated.save.economy.wallet.credits).toBe(13);
    expect(storage.slots.backup).toBe(legacy);
    storage.slots.main = '{damaged';
    expect((await service.update()).recovered).toBe(true);
    expect(storage.slots.quarantine).toBe('{damaged');
    storage.slots.main = '{invalid';
    storage.slots.backup = '{}';
    const before = { ...storage.slots };
    await expect(service.update()).rejects.toThrow('corrupt');
    expect(storage.slots).toEqual(before);
    expect(() => SaveMigration.migrate({ schemaVersion: 99 })).toThrow();
  });
  it('validates ledger totals, IDs, collection ownership and forbids transient gameplay state', () => {
    const s = createSaveGame(economyCatalog);
    expect(() => parseSaveGame({ ...s, position: [1, 2, 3] })).toThrow();
    expect(() =>
      parseSaveGame({
        ...s,
        economy: { ...s.economy, wallet: { ...s.economy.wallet, credits: -1 } },
      }),
    ).toThrow();
    expect(() =>
      parseSaveGame({
        ...s,
        economy: { ...s.economy, wallet: { ...s.economy.wallet, credits: 500 } },
      }),
    ).toThrow();
    expect(() =>
      parseSaveGame({ ...s, economy: { ...s.economy, collections: ['unknown'] } }),
    ).toThrow();
  });
  it('blocks local purchases during mission and delays settlement success until storage commit', async () => {
    const storage = new MemoryStore(),
      local = new LocalEconomyController(new SaveGameService(storage));
    await local.load();
    local.lock(true);
    await local.command({ type: 'buy', id: 'field-cell', quantity: 1 });
    expect(local.store.getState().error).toBe('locked');
    const m = manifest();
    let ready = false;
    expect(() =>
      local.settle(m, 'a', () => {
        ready = true;
      }),
    ).toThrow('pending');
    expect(ready).toBe(false);
    await local.reward(m, 'a');
    expect(ready).toBe(true);
    expect(local.settle(m, 'a')).toHaveLength(1);
    expect(
      local.store.getState().save.economy.ledger.filter((e) => e.id === 'reward:mission-1'),
    ).toHaveLength(1);
  });
});
