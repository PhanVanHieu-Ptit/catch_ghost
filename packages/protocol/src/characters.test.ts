import { expect, it } from 'vitest';
import { missionCommandSchema } from './missions.js';
it('allows character intents and rejects forged XP, actor IDs, rank and respec price', () => {
  const command = {
    missionId: 'm',
    sequence: 1,
    expectedRevision: 0,
    action: { type: 'character', action: { type: 'selectRole', roleId: 'researcher' } },
  };
  expect(missionCommandSchema.safeParse(command).success).toBe(true);
  for (const forged of [
    { ...command, xp: 999 },
    { ...command, actorId: 'other' },
    {
      ...command,
      action: { type: 'character', action: { type: 'respec', roleId: 'scout', credits: 0 } },
    },
    { ...command, action: { type: 'character', action: { type: 'grantXp', xp: 999 } } },
  ])
    expect(missionCommandSchema.safeParse(forged).success).toBe(false);
});
