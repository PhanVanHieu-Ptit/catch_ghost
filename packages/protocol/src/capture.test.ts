import { expect, it } from 'vitest';
import { captureCommandSchema, captureOptionsSchema } from './capture.js';
it('accepts intent only, rejecting forged progress/rewards, malformed values and arbitrary scenario fields', () => {
  const command = {
    sessionId: 'room',
    attempt: 1,
    sequence: 1,
    action: { type: 'adjust', frequency: 0.18, phase: 0.25 },
  };
  expect(captureCommandSchema.safeParse(command).success).toBe(true);
  for (const patch of [
    { rewards: 999 },
    { progress: 100 },
    { actorId: 'other' },
    { attempt: 0 },
    { sequence: Infinity },
  ])
    expect(captureCommandSchema.safeParse({ ...command, ...patch }).success).toBe(false);
  expect(
    captureCommandSchema.safeParse({ ...command, action: { ...command.action, frequency: NaN } })
      .success,
  ).toBe(false);
  expect(captureOptionsSchema.safeParse({ battery: 1000 }).success).toBe(false);
  expect(captureOptionsSchema.parse({}).assistedRhythm).toBe(true);
});
