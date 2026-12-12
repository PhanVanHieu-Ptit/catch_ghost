import { z } from 'zod';
import { teamPings, quickMessages, teamEmotes } from '@da-hanh/shared';

export const teamCommandSchema = z.strictObject({
  roomId: z.string().min(1).max(160),
  sequence: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  action: z.discriminatedUnion('type', [
    z.strictObject({ type: z.literal('captureSolo') }),
    z.strictObject({ type: z.literal('ping'), kind: z.enum(teamPings) }),
    z.strictObject({ type: z.literal('chat'), message: z.enum(quickMessages) }),
    z.strictObject({ type: z.literal('emote'), emote: z.enum(teamEmotes) }),
    z.strictObject({
      type: z.literal('spectate'),
      targetId: z.string().min(1).max(160).nullable(),
    }),
    z.strictObject({ type: z.literal('ability'), targetId: z.string().min(1).max(160) }),
  ]),
});
