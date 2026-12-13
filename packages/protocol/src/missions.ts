import { characterActionSchema } from './characters.js';
import { z } from 'zod';
import { captureCommandSchema } from './capture.js';
export const MISSION_ROOM = 'mission';
const id = z.string().min(1).max(160);
export const missionCommandSchema = z.strictObject({
  missionId: id,
  sequence: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  expectedRevision: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  action: z.discriminatedUnion('type', [
    z.strictObject({
      type: z.enum([
        'prepare',
        'ready',
        'deploy',
        'loaded',
        'cancel',
        'settle',
        'leave',
        'task',
        'ability',
      ]),
    }),
    z.strictObject({ type: z.literal('character'), action: characterActionSchema }),
    z.strictObject({
      type: z.literal('configure'),
      definitionId: id,
      difficulty: z.enum(['guided', 'standard', 'unstable']),
    }),
    z.strictObject({ type: z.literal('move'), nodeId: id }),
    z.strictObject({
      type: z.enum(['pickup', 'deposit', 'withdraw', 'drop', 'carryOffer', 'carryJoin']),
      itemId: id,
    }),
    z.strictObject({ type: z.literal('revive'), targetId: id }),
    z.strictObject({
      type: z.literal('launch'),
      confirmedRevision: z.number().int().nonnegative().nullable(),
    }),
    z.strictObject({
      type: z.literal('capture'),
      attempt: z.number().int().positive(),
      action: captureCommandSchema.shape.action,
    }),
  ]),
});

/** Creation options only; rewards, tuning and story completion are never client inputs. */
export const missionRoomOptionsSchema = z
  .object({
    definitionId: id.default('collection'),
    modeId: z.enum(['standard', 'research', 'endless', 'custom', 'training', 'relaxed']).optional(),
    custom: z
      .strictObject({
        missionId: z.enum(['collection', 'research', 'exploration', 'stabilization']),
        deadlineSeconds: z.number().int().min(120).max(1800),
        hazards: z.boolean(),
      })
      .optional(),
  })
  .refine((v) => !v.custom || v.modeId === 'custom', 'Custom rules require custom mode');
