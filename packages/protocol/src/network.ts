import { z } from 'zod';

const sequence = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
export const movementInputSchema = z.strictObject({
  sequence,
  moveX: z.number().min(-1).max(1),
  moveZ: z.number().min(-1).max(1),
  yaw: z.number().min(-Math.PI).max(Math.PI),
  pitch: z
    .number()
    .min(-Math.PI / 2)
    .max(Math.PI / 2),
  sprint: z.boolean(),
  crouch: z.boolean(),
});
export const inputBatchSchema = z.strictObject({
  roomId: z.string().min(1).max(160),
  epoch: z.number().int().nonnegative(),
  serverTick: z.number().int().nonnegative(),
  inputs: z.array(movementInputSchema).min(1).max(8),
});
export const doorCommandSchema = z.strictObject({
  roomId: z.string().min(1).max(160),
  sequence,
  doorId: z.string().min(1).max(160),
  expectedVersion: z.number().int().nonnegative(),
  open: z.boolean(),
});
export const networkPingSchema = z.strictObject({ sequence });
export const networkResyncSchema = z.strictObject({ roomId: z.string().min(1).max(160) });
