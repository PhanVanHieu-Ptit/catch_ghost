import { z } from 'zod';
import { artifactRarities } from '@da-hanh/shared';
export const CAPTURE_ROOM = 'resonance-capture';
const unit = z.number().finite().min(0).max(1);
export const captureOptionsSchema = z.strictObject({
  speciesId: z
    .string()
    .regex(/^[a-z][a-z0-9-]{1,40}$/)
    .default('ma-chuong'),
  assistedRhythm: z.boolean().default(true),
  rarity: z.enum(artifactRarities).default('Common'),
  anomaly: unit.default(0),
  equipment: z.enum(['baseline', 'calibrated']).default('baseline'),
  spiritState: z.enum(['restless', 'weakened']).default('weakened'),
});
export type CaptureOptions = z.infer<typeof captureOptionsSchema>;
export const captureCommandSchema = z.strictObject({
  sessionId: z.string().min(1).max(100),
  attempt: z.number().int().min(1),
  sequence: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  action: z.discriminatedUnion('type', [
    z.strictObject({
      type: z.enum([
        'detect',
        'scan',
        'stabilize',
        'start',
        'beat',
        'ready',
        'seal',
        'cancel',
        'retry',
      ]),
    }),
    z.strictObject({ type: z.literal('identify'), speciesId: z.string().min(1).max(64) }),
    z.strictObject({ type: z.literal('adjust'), frequency: unit, phase: unit }),
    z.strictObject({ type: z.literal('symbol'), symbol: z.number().int().min(0).max(3) }),
  ]),
});
