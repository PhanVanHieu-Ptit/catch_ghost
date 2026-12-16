import { z } from 'zod';
import {
  characterRoles,
  PROTOCOL_VERSION,
  type PublicRoom,
  type TeamCommand,
  type TeamReceipt,
  type MissionReceipt,
  type InputBatch,
  type DoorCommand,
  type RoomDelta,
  type RoomKeyframe,
} from '@da-hanh/shared';
import type { missionCommandSchema } from './missions.js';
import type { SafetyCommand, SafetyReceipt, SafetyState } from './safety.js';

export const MULTIPLAYER_ROOM = 'nightshift';
export const MULTIPLAYER_VERSION = 4;
export const roomCodeSchema = z.string().regex(/^[A-HJ-NP-Z2-9]{8}$/);
export const sessionRequestSchema = z.strictObject({
  protocolVersion: z.literal(PROTOCOL_VERSION),
  multiplayerVersion: z.literal(MULTIPLAYER_VERSION),
  name: z
    .string()
    .trim()
    .min(1)
    .max(24)
    .regex(/^[\p{L}\p{N} _.-]+$/u),
  token: z.string().min(1).max(512).optional(),
});
export const sessionResponseSchema = z.strictObject({
  id: z.string().uuid(),
  name: z.string(),
  token: z.string(),
  expiresAt: z.number(),
});
export type PlayerSession = z.infer<typeof sessionResponseSchema>;
export const roomOptionsSchema = z.strictObject({
  protocolVersion: z.literal(PROTOCOL_VERSION),
  multiplayerVersion: z.literal(MULTIPLAYER_VERSION),
  token: z.string().min(1).max(512),
  code: roomCodeSchema.optional(),
  visibility: z.enum(['public', 'private']).default('private'),
  capacity: z.number().int().min(1).max(4).default(4),
});
export const joinCodeSchema = z.strictObject({ token: z.string().max(512), code: roomCodeSchema });
export const lobbyCommandSchema = z.strictObject({
  roomId: z.string().min(1).max(160),
  sequence: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  expectedRevision: z.number().int().nonnegative(),
  action: z.discriminatedUnion('type', [
    z.strictObject({ type: z.enum(['prepare', 'start', 'close']) }),
    z.strictObject({ type: z.literal('ready'), ready: z.boolean() }),
    z.strictObject({ type: z.literal('character'), character: z.enum(characterRoles) }),
    z.strictObject({
      type: z.literal('equipment'),
      equipment: z.array(z.string().min(1).max(64)).max(8),
    }),
    z.strictObject({ type: z.literal('visibility'), visibility: z.enum(['public', 'private']) }),
    z.strictObject({
      type: z.literal('configure'),
      definitionId: z.string().min(1).max(64),
      difficulty: z.enum(['guided', 'standard', 'unstable']),
    }),
  ]),
});
export type LobbyCommand = z.infer<typeof lobbyCommandSchema>;
export type LobbyAction = LobbyCommand['action'];
export type LobbyError = 'invalid' | 'stale' | 'phase' | 'host' | 'notReady' | 'equipment';
export interface LobbyReceipt {
  readonly sequence: number;
  readonly ok: boolean;
  readonly error: LobbyError | null;
  readonly revision: number;
}
/** These maps are the shared message contract; identity never comes from a message payload. */
export interface MultiplayerClientMessages {
  'safety-command': SafetyCommand;
  'team-command': TeamCommand;
  'movement-input': InputBatch;
  'door-command': DoorCommand;
  'network-ping': { sequence: number };
  'network-resync': { roomId: string };
  'lobby-command': LobbyCommand;
  'match-command': z.infer<typeof missionCommandSchema>;
}
export interface MultiplayerServerMessages {
  'safety-state': SafetyState;
  'safety-receipt': SafetyReceipt;
  'team-receipt': TeamReceipt;
  'room-keyframe': RoomKeyframe;
  'room-delta': RoomDelta;
  'network-pong': { sequence: number };
  'door-receipt': { sequence: number; ok: boolean };
  'lobby-receipt': LobbyReceipt;
  'match-receipt': MissionReceipt;
  'network-invalid': { code: 'invalid' };
}
export interface RoomListResponse {
  readonly rooms: readonly PublicRoom[];
}
