import { expect, it } from 'vitest';
import {
  CHARACTER_SAVE_KEY,
  LocalCharacterProgression,
  SOLO_CHARACTER_ID,
} from './CharacterProgression.js';
function storage(raw: string | null = null) {
  const values = new Map<string, string>();
  if (raw !== null) values.set(CHARACTER_SAVE_KEY, raw);
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  };
}
it('persists earned progression and restores it across browser sessions without importing it online', () => {
  const s = storage(),
    local = new LocalCharacterProgression(s);
  local.authority.player(SOLO_CHARACTER_ID).grant({
    missionId: 'real-mission',
    training: false,
    outcome: 'Success',
    status: 'Extracted',
    optionalCount: 0,
    credits: 100,
    research: 10,
    discoveries: ['known-code'],
    roleId: 'scout',
  });
  local.publish();
  const fresh = new LocalCharacterProgression(s);
  expect(fresh.store.getState().profile).toEqual(local.store.getState().profile);
  expect(fresh.store.getState().profile.paidDiscoveries).toEqual(['known-code']);
  fresh.lock(true);
  fresh.command({ type: 'selectRole', roleId: 'carrier' });
  expect(fresh.store.getState().error).toBe('phase');
});
it('quarantines corrupt and incompatible saves, import is atomic and reset is explicit', () => {
  for (const raw of ['', '{broken', JSON.stringify({ schemaVersion: 99 })]) {
    const s = storage(raw),
      local = new LocalCharacterProgression(s);
    expect(local.store.getState().corrupt).toBe(true);
    local.command({ type: 'selectRole', roleId: 'carrier' });
    local.publish();
    expect(s.getItem(CHARACTER_SAVE_KEY)).toBe(raw);
    const before = local.store.getState().profile;
    expect(local.import('{bad')).toBe(false);
    expect(local.store.getState().profile).toEqual(before);
    local.reset();
    expect(local.store.getState().corrupt).toBe(false);
    expect(JSON.parse(s.getItem(CHARACTER_SAVE_KEY)!).schemaVersion).toBe(1);
  }
});
it('reports failed storage and keeps an exportable in-memory profile', () => {
  const local = new LocalCharacterProgression({
    getItem: () => null,
    setItem: () => {
      throw new Error('quota');
    },
  });
  local.command({ type: 'selectRole', roleId: 'carrier' });
  expect(local.store.getState().unsaved).toBe(true);
  expect(JSON.parse(local.export()).selectedRole).toBe('carrier');
});
