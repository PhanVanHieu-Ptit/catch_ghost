import { z } from 'zod';
export const ECONOMY_ROOM = 'economy';
const id = z
  .string()
  .min(1)
  .max(180)
  .regex(/^[a-zA-Z0-9_.:-]+$/);
export const economyCommandSchema = z.strictObject({
  id,
  expectedRevision: z.number().int().min(0).max(1_000_000_000),
  action: z.discriminatedUnion('type', [
    z.strictObject({ type: z.literal('buy'), id, quantity: z.number().int().min(1).max(99) }),
    z.strictObject({ type: z.literal('craft'), id, quantity: z.number().int().min(1).max(99) }),
    z.strictObject({ type: z.literal('upgrade'), id }),
    z.strictObject({ type: z.literal('display'), id: id.nullable() }),
  ]),
});
