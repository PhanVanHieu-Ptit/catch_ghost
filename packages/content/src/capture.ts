import { z } from 'zod';
import { artifactRarities, ghostAbilities, type CaptureTuning } from '@da-hanh/shared';
import defaults from './capture.default.json' with { type: 'json' };
const positive = z.number().finite().positive();
const unit = positive.max(1);
export const captureTuningSchema = z.strictObject({
  version: z.string().min(1),
  base: z
    .strictObject({
      scanSeconds: positive.max(10),
      stabilizeSeconds: positive.max(10),
      lockSeconds: positive.max(10),
      graceSeconds: unit,
      decayPerSecond: positive.max(100),
      timeoutSeconds: positive.max(600),
      retrySeconds: positive.max(30),
      tolerance: unit.min(0.01).max(0.2),
      maxMistakes: z.number().int().min(1).max(20),
      symbolCount: z.number().int().min(2).max(8),
      rhythmBeats: z.number().int().min(2).max(8),
      beatSeconds: positive.min(1).max(5),
      beatWindow: positive.min(0.15).max(0.5),
      helperBonus: unit,
      helperCap: unit,
    })
    .refine(
      (b) => b.beatWindow * 2 < b.beatSeconds && b.helperBonus <= b.helperCap,
      'Inconsistent capture timing/bonus',
    ),
  species: z.record(z.enum(ghostAbilities), z.number().min(0).max(1)),
  rarity: z.record(z.enum(artifactRarities), z.number().min(0).max(1)),
  equipment: z.strictObject({ baseline: z.literal(0), calibrated: z.number().min(-0.3).max(0) }),
  spiritState: z.strictObject({ restless: z.number().min(0).max(1), weakened: z.literal(0) }),
  anomalyWeight: unit,
  partyWeight: unit,
  maxDifficulty: positive.min(1).max(3),
  rewards: z.strictObject({
    credits: z.number().int().nonnegative(),
    research: z.number().int().nonnegative(),
  }),
});
export const captureTuning: CaptureTuning = captureTuningSchema.parse(defaults);
