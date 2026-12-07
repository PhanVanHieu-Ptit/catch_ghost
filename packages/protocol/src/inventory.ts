import { z } from 'zod';
import { equipmentSlots } from '@da-hanh/shared';
export const INVENTORY_ROOM = 'inventory';
const id = z.string().min(1).max(160);
export const inventoryCommandSchema = z.strictObject({
  sessionId: id,
  sequence: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  expectedRevision: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  action: z.discriminatedUnion('type', [
    z.strictObject({
      type: z.literal('move'),
      itemId: id,
      quantity: z.number().int().positive().max(100),
      to: z.discriminatedUnion('kind', [
        z.strictObject({ kind: z.literal('world') }),
        z.strictObject({
          kind: z.literal('backpack'),
          actorId: id,
          index: z.number().int().min(0).max(95),
        }),
        z.strictObject({ kind: z.literal('equipment'), actorId: id, slot: z.enum(equipmentSlots) }),
      ]),
    }),
    z.strictObject({
      type: z.literal('bind'),
      itemId: id.nullable(),
      index: z.number().int().min(0).max(9),
    }),
    z.strictObject({ type: z.literal('use'), itemId: id, targetItemId: id.optional() }),
    z.strictObject({ type: z.enum(['select', 'stop', 'recharge']), itemId: id }),
  ]),
});
