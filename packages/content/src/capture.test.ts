import { expect, it } from 'vitest';
import { captureTuning, captureTuningSchema } from './capture.js';
it('rejects impossible timing, absent species factors and invalid equipment bonuses', () => {
  expect(captureTuningSchema.safeParse({ ...captureTuning, species: {} }).success).toBe(false);
  expect(
    captureTuningSchema.safeParse({ ...captureTuning, equipment: { baseline: -1, calibrated: 0 } })
      .success,
  ).toBe(false);
  expect(
    captureTuningSchema.safeParse({
      ...captureTuning,
      base: { ...captureTuning.base, beatSeconds: 0.4, beatWindow: 0.5 },
    }).success,
  ).toBe(false);
});
