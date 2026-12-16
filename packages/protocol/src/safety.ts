import { z } from 'zod';

export const communicationSettingsSchema = z.strictObject({
  communication: z.enum(['off', 'preset']),
  discoverable: z.boolean(),
});
export const safetyCommandSchema = z.strictObject({
  roomId: z.string().min(1).max(160),
  sequence: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  action: z.discriminatedUnion('type', [
    z.strictObject({ type: z.literal('clearBlocks') }),
    z.strictObject({ type: z.literal('settings'), settings: communicationSettingsSchema }),
    z.strictObject({
      type: z.enum(['mute', 'block']),
      targetId: z.string().min(1).max(160),
      enabled: z.boolean(),
    }),
    z.strictObject({
      type: z.literal('report'),
      targetId: z.string().min(1).max(160),
      reason: z.enum(['harassment', 'cheating', 'griefing', 'inappropriateName']),
    }),
    z.strictObject({ type: z.literal('kick'), targetId: z.string().min(1).max(160) }),
  ]),
});
export type SafetyCommand = z.infer<typeof safetyCommandSchema>;
export type CommunicationSettings = z.infer<typeof communicationSettingsSchema>;
export interface SafetyState {
  settings: CommunicationSettings;
  muted: string[];
  blocked: string[];
  reports: { targetId: string; reason: string }[];
}
export interface SafetyReceipt {
  sequence: number;
  ok: boolean;
  error: 'invalid' | 'host' | 'phase' | 'limited' | null;
}
export const accountDeleteSchema = z.strictObject({ confirm: z.literal('DELETE') });
