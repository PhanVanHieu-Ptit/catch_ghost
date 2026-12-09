import { expect, it } from 'vitest';
import { missionCommandSchema } from './missions.js';
it('accepts intents and rejects forged outcome, position, reward, actor identity and invalid numbers', () => {
  const command = { missionId: 'm', sequence: 1, expectedRevision: 0, action: { type: 'task' } };
  expect(missionCommandSchema.safeParse(command).success).toBe(true);
  for (const patch of [
    { actorId: 'other' },
    { credits: 100 },
    { outcome: 'Success' },
    { position: [0, 0, 0] },
    { sequence: NaN },
    { expectedRevision: -1 },
  ])
    expect(missionCommandSchema.safeParse({ ...command, ...patch }).success).toBe(false);
  for (const action of [
    { type: 'complete', objectiveId: 'x' },
    { type: 'launch', confirmedRevision: -1 },
    { type: 'capture', attempt: 1, action: { type: 'adjust', frequency: Infinity, phase: 0 } },
  ])
    expect(missionCommandSchema.safeParse({ ...command, action }).success).toBe(false);
});
