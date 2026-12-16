import { PROTOCOL_VERSION } from '@da-hanh/shared';
import { z } from 'zod';
export * from './capture.js';

export const DIAGNOSTICS_ROOM = 'diagnostics';
export const healthSchema = z.strictObject({
  status: z.literal('ok'),
  service: z.literal('da-hanh-server'),
  protocolVersion: z.literal(PROTOCOL_VERSION),
});
export type HealthResponse = z.infer<typeof healthSchema>;

export const pingSchema = z.strictObject({
  protocolVersion: z.literal(PROTOCOL_VERSION),
  requestId: z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/),
});
export const pongSchema = pingSchema;
export const protocolErrorSchema = z.strictObject({
  code: z.literal('INVALID_MESSAGE'),
});
export type PingMessage = z.infer<typeof pingSchema>;
export type PongMessage = z.infer<typeof pongSchema>;
export * from './inventory.js';
export * from './missions.js';
export * from './characters.js';
export * from './economy.js';
export * from './multiplayer.js';
export * from './network.js';

export * from './cooperation.js';
export * from './safety.js';
