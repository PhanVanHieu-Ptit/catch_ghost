import { describe, expect, it } from 'vitest';
import { characterCatalog as c } from '@da-hanh/content';
import type { CharacterRewardContext } from '@da-hanh/shared';
import {
  CharacterProgression,
  availableSkillPoints,
  characterLevel,
  characterMastery,
  characterReduction,
  researchRank,
} from '@da-hanh/game-core';
const reward = (
  id = 'mission-1',
  overrides: Partial<CharacterRewardContext> = {},
): CharacterRewardContext => ({
  missionId: id,
  training: false,
  outcome: 'Success',
  status: 'Extracted',
  optionalCount: 0,
  credits: 150,
  research: 10,
  discoveries: ['first'],
  roleId: 'scout',
  ...overrides,
});
function experienced() {
  const p = new CharacterProgression(c);
  for (let i = 0; i < 18; i++) p.grant(reward(`m-${i}`, { discoveries: [`code-${i}`] }));
  return p;
}
describe('character progression transactions', () => {
  it('derives exact XP boundaries, mastery, rank and mission dedup without consuming research', () => {
    const p = new CharacterProgression(c);
    expect(characterLevel(c, p.snapshot())).toBe(1);
    p.grant(reward());
    const once = p.snapshot();
    p.grant(reward());
    expect(p.snapshot()).toEqual(once);
    expect(characterLevel(c, once)).toBe(2);
    expect(researchRank(c, once)).toBe(1);
    expect(characterMastery(c, once, 'scout')).toBe(0);
    expect(once.achievements).toContain('first-return');
    expect(availableSkillPoints(c, once)).toBe(1);
    expect(p.command({ type: 'upgradeSkill', skillId: 'scout.practice' })).toBeNull();
    expect(p.snapshot()).toMatchObject({
      xp: 100,
      research: 10,
      credits: 120,
      skills: { 'scout.practice': 1 },
    });
    expect(availableSkillPoints(c, p.snapshot())).toBe(0);
  });
  it('rejects max, unmet prerequisites, points, insufficient funds and in-mission edits atomically', () => {
    const p = new CharacterProgression(c),
      before = p.snapshot();
    expect(p.command({ type: 'upgradeSkill', skillId: 'scout.practice' })).toBe('points');
    expect(p.command({ type: 'selectRole', roleId: 'carrier' }, false)).toBe('phase');
    expect(p.snapshot()).toEqual(before);
    const veteran = experienced();
    expect(veteran.command({ type: 'upgradeSkill', skillId: 'scout.specialist' })).toBe(
      'prerequisite',
    );
    for (let i = 0; i < 3; i++)
      expect(veteran.command({ type: 'upgradeSkill', skillId: 'scout.practice' })).toBeNull();
    const max = veteran.snapshot();
    expect(veteran.command({ type: 'upgradeSkill', skillId: 'scout.practice' })).toBe('max');
    expect(veteran.snapshot()).toEqual(max);
    const poor = new CharacterProgression(c);
    poor.grant(reward('poor', { credits: 0 }));
    const saved = poor.snapshot();
    expect(poor.command({ type: 'upgradeSkill', skillId: 'scout.practice' })).toBe('funds');
    expect(poor.snapshot()).toEqual(saved);
  });
  it('respec returns exact points and costs, leaves other roles/mastery intact and cannot generate credits', () => {
    const p = experienced();
    p.command({ type: 'upgradeSkill', skillId: 'scout.practice' });
    p.command({ type: 'selectRole', roleId: 'technician' });
    p.command({ type: 'upgradeSkill', skillId: 'technician.practice' });
    p.command({ type: 'selectRole', roleId: 'scout' });
    const before = p.snapshot();
    expect(p.command({ type: 'respec', roleId: 'scout' })).toBeNull();
    expect(p.snapshot().credits).toBe(before.credits + 30 - c.respec.credits);
    expect(p.snapshot().skills).toEqual({ 'technician.practice': 1 });
    expect(p.snapshot().mastery).toEqual(before.mastery);
    expect(availableSkillPoints(c, p.snapshot())).toBe(availableSkillPoints(c, before) + 1);
    const after = p.snapshot();
    expect(p.command({ type: 'respec', roleId: 'scout' })).toBe('invalid');
    expect(p.snapshot()).toEqual(after);
    p.command({ type: 'upgradeSkill', skillId: 'scout.practice' });
    p.command({ type: 'respec', roleId: 'scout' });
    expect(p.snapshot().credits).toBe(after.credits - c.respec.credits);
  });
  it('caps additive effects, preserves baseline stats and applies cosmetics without stat changes', () => {
    const p = experienced();
    p.command({ type: 'selectRole', roleId: 'technician' });
    for (let i = 0; i < 3; i++) p.command({ type: 'upgradeSkill', skillId: 'technician.practice' });
    for (let i = 0; i < 2; i++)
      p.command({ type: 'upgradeSkill', skillId: 'technician.specialist' }); // mastery lock; restore earned technician mastery below
    const save = p.snapshot();
    save.mastery.technician = 500;
    p.restore(save);
    for (let i = 0; i < 2; i++)
      expect(p.command({ type: 'upgradeSkill', skillId: 'technician.specialist' })).toBeNull();
    expect(characterReduction(c, p.snapshot(), 'drain')).toBe(c.powerCap);
    const before = characterReduction(c, p.snapshot(), 'drain');
    expect(p.command({ type: 'equipCosmetic', cosmeticId: 'technician.field' })).toBeNull();
    expect(characterReduction(c, p.snapshot(), 'drain')).toBe(before);
    expect(p.role().stats.batteryCapacity).toBe(100);
  });
  it('training, abort, lost and left behind cannot grant XP or mastery; failure research is retained', () => {
    for (const context of [
      reward('training', { training: true }),
      reward('abort', { outcome: 'SystemAbort' }),
      reward('lost', { outcome: 'Lost', status: 'Lost', credits: 0, research: 5 }),
      reward('left', { status: 'LeftBehind', credits: 0, research: 5 }),
    ]) {
      const p = new CharacterProgression(c);
      p.grant(context);
      expect(p.snapshot().xp).toBe(0);
      expect(p.snapshot().mastery.scout).toBe(0);
      expect(p.snapshot().research).toBe(
        context.training || context.outcome === 'SystemAbort' ? 0 : 5,
      );
    }
  });
  it('unlocks cosmetics and role diversity from actual earned counters; restores safely and rejects config changes', () => {
    const p = new CharacterProgression(c);
    expect(p.command({ type: 'equipCosmetic', cosmeticId: 'scout.field' })).toBe('locked');
    for (const roleId of ['scout', 'technician', 'researcher', 'carrier'] as const)
      p.grant(reward(roleId, { roleId, optionalCount: 999 }));
    expect(p.snapshot().achievements).toContain('versatile');
    expect(p.snapshot().xp).toBe(4 * c.rewards.maxXpPerMission);
    const restored = new CharacterProgression(c);
    restored.restore(p.snapshot());
    expect(restored.snapshot()).toEqual(p.snapshot());
    const invalid = p.snapshot();
    invalid.configVersion = 'future';
    expect(() => restored.restore(invalid)).toThrow();
    expect(restored.snapshot()).toEqual(p.snapshot());
  });
});
