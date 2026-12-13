import { z } from 'zod';
import { contentEffectKinds, artifactRarities } from '@da-hanh/shared';
import { mapKitSchema } from '../maps.js';
const id = z
  .string()
  .regex(/^[a-z][a-z0-9_.-]*$/)
  .max(120);
const key = id;
const positive = z.number().finite().positive();
const integer = z.number().int().nonnegative().max(1000000);
const ids = z.array(id).refine((v) => new Set(v).size === v.length, 'Duplicate reference');
const predicate = z.strictObject({
  fact: id,
  op: z.enum(['eq', 'gte', 'lte']),
  value: z.number().finite(),
});
export const contentRuleSchema = z.strictObject({
  id,
  when: z.array(predicate).min(1),
  effects: z
    .array(
      z.strictObject({
        kind: z.enum(contentEffectKinds),
        target: z.enum(['self', 'actor', 'room', 'cargo']),
        amount: z.number().finite().min(-100).max(100),
        seconds: positive.max(120),
      }),
    )
    .min(1),
  warningSeconds: z.number().finite().min(0).max(30),
  cooldownSeconds: positive.max(3600),
  maxActivations: integer.min(1).max(100),
});
const common = { id, name: key, description: key, assetId: id, runtimeId: id.nullable() };
const tier = z.enum(['guided', 'standard', 'unstable']);
const vector = z.tuple([z.number().finite(), z.number().finite(), z.number().finite()]);
export const packAssetsSchema = z
  .array(
    z.discriminatedUnion('kind', [
      z.strictObject({
        id,
        kind: z.literal('procedural'),
        parts: z
          .array(
            z.strictObject({
              primitive: z.enum(['box', 'sphere', 'cylinder']),
              position: vector,
              scale: vector.refine((v) => v.every((n) => n > 0 && n <= 20), 'Invalid scale'),
              color: z.string().regex(/^#[a-f0-9]{6}$/i),
            }),
          )
          .min(1)
          .max(16),
      }),
      z.strictObject({ id, kind: z.literal('file'), path: z.string().min(1) }),
    ]),
  )
  .min(1);
export const contentPackSchema = z.strictObject({
  schemaVersion: z.literal(1),
  id,
  version: id,
  requires: ids,
  status: z.literal('simulation-validated-blockout'),
  facts: z.array(
    z.strictObject({
      id,
      min: z.number().finite(),
      max: z.number().finite(),
      source: z.enum(['world', 'equipment', 'notebook']),
      description: key,
    }),
  ),
  maps: z
    .array(
      z.strictObject({
        ...common,
        visual: z.strictObject({
          palette: z.array(z.string().regex(/^#[a-f0-9]{6}$/i)).min(3),
          materials: key,
          landmarks: z.array(key).min(2),
        }),
        storytelling: z.array(z.strictObject({ areaId: id, clue: key })).min(3),
        mechanics: z.array(z.strictObject({ description: key, rule: contentRuleSchema })).min(1),
        ecology: z
          .array(
            z.strictObject({
              ghostId: id,
              habitat: id,
              role: z.enum(['resident', 'migrant', 'apex']),
              preyIds: ids,
              avoidsIds: ids,
            }),
          )
          .min(4),
        loot: z
          .array(
            z.strictObject({
              artifactId: id,
              weight: positive.max(1000),
              minTier: tier,
              maxPerRun: integer.min(1).max(10),
            }),
          )
          .min(1),
        difficulty: z
          .array(
            z.strictObject({
              id: tier,
              maxActiveGhosts: integer.min(1).max(8),
              eventBudget: integer.min(1).max(10),
              lootRolls: integer.min(1).max(30),
              pressurePerMinute: positive.max(20),
              unlockAfter: id.nullable(),
            }),
          )
          .length(3),
        eventIds: ids.min(5),
        extractions: z
          .array(
            z.strictObject({
              id,
              name: key,
              areaId: id,
              when: z.array(predicate),
              holdSeconds: positive.max(120),
              fallback: z.boolean(),
            }),
          )
          .min(2),
        kit: mapKitSchema,
      }),
    )
    .length(1),
  ghosts: z.array(
    z.strictObject({
      ...common,
      mapId: id,
      evidence: z
        .array(
          z.strictObject({
            id,
            channel: z.enum(['shape', 'cadence', 'residue']),
            description: key,
          }),
        )
        .length(3),
      behavior: key,
      counterplay: key,
      rules: z.array(contentRuleSchema).min(1),
      capture: z.strictObject({
        explanation: key,
        when: z.array(predicate).min(2),
        holdSeconds: positive.max(60),
      }),
    }),
  ),
  artifacts: z.array(
    z.strictObject({
      ...common,
      mapId: id,
      value: integer.min(1),
      weightKg: positive.max(20),
      rarity: z.enum(artifactRarities),
      handling: key,
      rules: z.array(contentRuleSchema).min(1),
    }),
  ),
  equipment: z.array(
    z.strictObject({
      ...common,
      purpose: key,
      limitation: key,
      charges: integer.min(1).max(100),
      rules: z.array(contentRuleSchema).min(1),
    }),
  ),
  roles: z.array(z.strictObject({ ...common, specialty: key })),
  missions: z.array(
    z.strictObject({
      ...common,
      mapId: id,
      kind: z.enum(['regular', 'story']),
      tier,
      prerequisites: ids,
      briefing: key,
      resolution: key,
      objectives: z
        .array(
          z.strictObject({
            id,
            description: key,
            kind: z.enum(['recover', 'identify', 'capture', 'survey', 'stabilize', 'extract']),
            targetId: id,
            count: integer.min(1).max(100),
            required: z.boolean(),
            participants: integer.min(1).max(4),
          }),
        )
        .min(2),
      reward: z.strictObject({ credits: integer, research: integer }),
    }),
  ),
  events: z.array(
    z.strictObject({
      ...common,
      mapId: id,
      warning: key,
      response: key,
      minimumWarningSeconds: positive.min(2),
      tier,
      weight: positive,
      rule: contentRuleSchema,
    }),
  ),
  decorations: z.array(
    z.strictObject({
      ...common,
      area: z.enum([
        'operations',
        'vault',
        'research',
        'habitat',
        'workshop',
        'rest',
        'simulation',
        'archives',
      ]),
      placement: z.enum(['floor', 'wall', 'table']),
      unlockMissionId: id.nullable(),
    }),
  ),
  strings: z.strictObject({
    vi: z.record(key, z.string().min(1)),
    en: z.record(key, z.string().min(1)),
  }),
});
export type ContentPack = z.infer<typeof contentPackSchema>;
export type PackAsset = z.infer<typeof packAssetsSchema>[number];
