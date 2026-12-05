import { z } from 'zod';
import { artifactBehaviorTypes, artifactRarities, type ArtifactCatalog } from '@da-hanh/shared';
import defaults from './artifacts.default.json' with { type: 'json' };

const id = z.string().regex(/^[a-z][a-z0-9_.-]*$/);
const positive = z.number().finite().positive();
const nonnegative = z.number().finite().nonnegative();
const probability = z.number().min(0).max(1);
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const range = z.tuple([positive, positive]);
const timing = {
  interval: range,
  chance: probability,
  duration: positive,
  whileCarried: z.boolean(),
};
const behaviorSchema = z.discriminatedUnion('type', [
  z.strictObject({ ...timing, type: z.literal('randomAudio'), radius: positive }),
  z.strictObject({ ...timing, type: z.literal('selfMove'), radius: positive, speed: positive }),
  z.strictObject({ ...timing, type: z.literal('weightShift'), multiplier: range }),
  z.strictObject({
    ...timing,
    type: z.literal('light'),
    intensity: positive,
    radius: positive,
    color,
  }),
  z.strictObject({
    ...timing,
    type: z.literal('attractSpirit'),
    radius: positive,
    strength: positive,
  }),
  z.strictObject({
    ...timing,
    type: z.literal('interference'),
    radius: positive,
    strength: probability,
  }),
  z.strictObject({
    ...timing,
    type: z.literal('illusion'),
    radius: positive,
    count: z.number().int().min(1).max(8),
  }),
  z.strictObject({
    ...timing,
    type: z.literal('teleport'),
    radius: positive,
    attempts: z.number().int().min(1).max(16),
  }),
  z.strictObject({
    ...timing,
    type: z.literal('environment'),
    event: z.enum(['lightDim', 'pipeKnock']),
    radius: positive,
    strength: probability,
  }),
]);
export const artifactCatalogSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    contentVersion: id,
    tuning: z.strictObject({
      rarities: z.strictObject(
        Object.fromEntries(
          artifactRarities.map((rarity) => [
            rarity,
            z.strictObject({ spawnWeight: nonnegative, valueMultiplier: nonnegative }),
          ]),
        ) as Record<
          (typeof artifactRarities)[number],
          z.ZodObject<{ spawnWeight: typeof nonnegative; valueMultiplier: typeof nonnegative }>
        >,
      ),
      valueFloor: probability,
      extraction: z.strictObject({
        radius: positive,
        launchSeconds: positive,
        deadlineSeconds: positive,
        quota: nonnegative,
      }),
      maxStepSeconds: positive.max(0.1),
    }),
    artifacts: z
      .array(
        z.strictObject({
          id,
          name: id,
          description: id,
          rarity: z.enum(artifactRarities),
          value: nonnegative,
          weight: positive,
          size: z.tuple([positive, positive, positive]),
          durability: positive,
          anomalyContribution: nonnegative,
          behaviorType: z.enum(artifactBehaviorTypes),
          behaviors: z.array(behaviorSchema).min(1),
          spawnRules: z.strictObject({
            locations: z.array(id).min(1),
            areas: z.array(id).min(1),
            minAnomaly: nonnegative,
            maxAnomaly: nonnegative,
            minPlayers: z.number().int().min(1).max(4),
            maxPerMission: z.number().int().positive(),
            weight: nonnegative,
          }),
          model: z.strictObject({
            primitive: z.enum(['box', 'sphere', 'cylinder']),
            color,
            emissive: color,
          }),
          audio: z.strictObject({
            waveform: z.enum(['sine', 'triangle']),
            frequency: positive.max(20000),
            duration: positive.max(5),
            gain: probability,
            caption: id,
          }),
          interactionRules: z.strictObject({
            inspect: z.boolean(),
            pickup: z.boolean(),
            carriers: z.union([z.literal(1), z.literal(2)]),
            twoHanded: z.boolean(),
            depositSeconds: positive,
            minimumExtractDurability: nonnegative,
          }),
        }),
      )
      .min(1),
    strings: z.strictObject({
      vi: z.record(id, z.string().min(1)),
      en: z.record(id, z.string().min(1)),
    }),
  })
  .superRefine((catalog, ctx) => {
    const ids = new Set<string>();
    for (const [index, a] of catalog.artifacts.entries()) {
      const fail = (message: string) =>
        ctx.addIssue({ code: 'custom', path: ['artifacts', index], message });
      if (ids.has(a.id)) fail(`Duplicate artifact: ${a.id}`);
      ids.add(a.id);
      if (a.spawnRules.minAnomaly > a.spawnRules.maxAnomaly) fail('Reversed anomaly bounds');
      if (a.interactionRules.minimumExtractDurability > a.durability)
        fail('Impossible extraction durability');
      if (
        a.interactionRules.carriers === 2 &&
        (!a.interactionRules.twoHanded || a.spawnRules.minPlayers < 2)
      )
        fail('Pair artifact requires two players and hands');
      const types = new Set(a.behaviors.map((b) => b.type));
      if (!types.has(a.behaviorType) || types.size !== a.behaviors.length)
        fail('Missing primary or duplicate behavior');
      for (const b of a.behaviors) {
        if (b.interval[0] > b.interval[1] || b.duration > b.interval[0])
          fail('Behavior duration must fit minimum interval');
        if (b.type === 'weightShift' && b.multiplier[0] > b.multiplier[1])
          fail('Reversed weight range');
        if ((b.type === 'selfMove' || b.type === 'teleport') && b.whileCarried)
          fail('Cannot move a carried artifact');
      }
      for (const key of [a.name, a.description, a.audio.caption])
        if (!catalog.strings.vi[key] || !catalog.strings.en[key])
          fail(`Missing translation: ${key}`);
    }
    if (!Object.values(catalog.tuning.rarities).some((r) => r.spawnWeight > 0))
      ctx.addIssue({ code: 'custom', message: 'All rarities disabled' });
    if (catalog.tuning.extraction.launchSeconds > catalog.tuning.extraction.deadlineSeconds)
      ctx.addIssue({ code: 'custom', message: 'Launch exceeds deadline' });
  });

/** Parse before deployment. No coercion or silent fallback for invalid content. */
export function loadArtifactCatalog(input: unknown): ArtifactCatalog {
  return freeze(artifactCatalogSchema.parse(input));
}
function freeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}
export const artifactCatalog = loadArtifactCatalog(defaults);
