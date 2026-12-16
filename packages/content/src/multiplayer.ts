import { z } from 'zod';
import defaults from './multiplayer.default.json' with { type: 'json' };
import { cooperativeTuningSchema } from './cooperation.js';
import { inventoryCatalog } from './inventory.js';
export const multiplayerTuningSchema = z
  .strictObject({
    version: z.literal('multiplayer-1'),
    cooperation: cooperativeTuningSchema,
    safety: z.strictObject({
      communicationDefault: z.literal('off'),
      discoverableDefault: z.literal(false),
      reportRetentionDays: z.number().int().min(1).max(7),
      maxReports: z.number().int().min(1).max(10000),
      reportsPerMinute: z.number().int().min(1).max(10),
      maxSessions: z.number().int().min(1).max(10000),
      maxRelations: z.number().int().min(1).max(100),
      commandBurst: z.number().int().min(1).max(10),
      commandsPerSecond: z.number().positive().max(2),
    }),
    fixedStepHz: z.number().int().min(10).max(60),
    snapshotHz: z.number().int().min(1).max(20),
    inputHz: z.number().int().min(5).max(30),
    interpolationMs: z.number().min(50).max(500),
    keyframeSeconds: z.number().min(0.5).max(10),
    interestRadius: z.number().min(8).max(200),
    maxPendingInputs: z.number().int().min(8).max(180),
    maxInputAgeMs: z.number().min(500).max(5000),
    inputTimeoutMs: z.number().min(100).max(1000),
    maxMessagesPerSecond: z.number().int().min(60).max(180),
    movementSpeed: z.number().positive().max(8),
    sprintMultiplier: z.number().min(1).max(2),
    crouchMultiplier: z.number().positive().max(1),
    reconnectSeconds: z.number().positive().max(120),
    abandonedRoomSeconds: z.number().positive().max(300),
    idleRoomSeconds: z.number().positive().max(3600),
    maximumRoomSeconds: z.number().positive().max(86400),
    resultsSeconds: z.number().positive().max(600),
    readyCountdownSeconds: z.number().positive().max(10),
    sessionTtlSeconds: z.number().int().positive().max(86400),
    maxEquipment: z.number().int().min(3).max(8),
    defaultEquipment: z.array(z.string()).min(3).max(8),
    requiredEquipment: z.array(z.string()).min(1).max(8),
  })
  .superRefine((c, ctx) => {
    if (
      c.abandonedRoomSeconds < c.reconnectSeconds ||
      c.snapshotHz > c.fixedStepHz ||
      c.defaultEquipment.length > c.maxEquipment ||
      new Set(c.defaultEquipment).size !== c.defaultEquipment.length ||
      !c.requiredEquipment.every((id) => c.defaultEquipment.includes(id)) ||
      !c.defaultEquipment.every((id) => inventoryCatalog.items.some((i) => i.id === id))
    )
      ctx.addIssue({ code: 'custom', message: 'Invalid multiplayer baseline' });
  });
export const multiplayerTuning = Object.freeze(multiplayerTuningSchema.parse(defaults));
export type MultiplayerTuning = z.infer<typeof multiplayerTuningSchema>;
