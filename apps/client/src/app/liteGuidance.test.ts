import { describe, expect, it } from 'vitest';
import { liteGuidance } from './liteGuidance.js';

const exploring = {
  phase: 'Exploring' as const,
  hidden: false,
  enemy: 'Dormant' as const,
  prompt: null,
  pickup: 0,
  value: 0,
  bag: [],
};
const loot = { target: 'artifact', action: 'pickup' as const, disabled: null };

describe('Lite contextual instructions', () => {
  it('teaches the first pickup, then guides exploration and returning at quota', () => {
    expect(liteGuidance(exploring, 70)).toBe('guideFirst');
    expect(liteGuidance({ ...exploring, prompt: loot }, 70)).toBe('guidePickup');
    expect(liteGuidance({ ...exploring, prompt: loot, pickup: 0.4 }, 70)).toBe('guideCollecting');
    const bag = [{ id: 'a', definitionId: 'bell', weight: 1, value: 25 }];
    expect(liteGuidance({ ...exploring, bag, value: 25 }, 70)).toBe('guideExplore');
    expect(liteGuidance({ ...exploring, bag, value: 70 }, 70)).toBe('guideReturn');
    // Dropping cargo below quota must remove the instruction to return with a full haul.
    expect(liteGuidance({ ...exploring, bag, value: 25 }, 70)).toBe('guideExplore');
  });

  it.each(['Alert', 'Chase', 'Interact'] as const)('prioritizes survival during %s', (enemy) => {
    expect(liteGuidance({ ...exploring, enemy, prompt: loot, value: 80 }, 70)).toBe('guideDanger');
  });

  it('explains rejected interactions instead of instructing an impossible pickup or hide', () => {
    for (const disabled of ['bagFull', 'overweight'] as const)
      expect(liteGuidance({ ...exploring, prompt: { ...loot, disabled } }, 70)).toBe('guideFull');
    expect(
      liteGuidance(
        { ...exploring, prompt: { target: 'hide', action: 'hide', disabled: 'seen' } },
        70,
      ),
    ).toBe('guideDanger');
  });

  it('guides actual hiding and extraction phases before suggesting more exploration', () => {
    expect(liteGuidance({ ...exploring, hidden: true, enemy: 'Chase' }, 70)).toBe('guideHidden');
    expect(
      liteGuidance(
        { ...exploring, prompt: { target: 'exit', action: 'extract', disabled: null } },
        70,
      ),
    ).toBe('guideExit');
    expect(liteGuidance({ ...exploring, phase: 'Extracting' }, 70)).toBe('guideExtracting');
    expect(liteGuidance({ ...exploring, phase: 'Extracting', enemy: 'Interact' }, 70)).toBe(
      'guideDanger',
    );
  });
});
