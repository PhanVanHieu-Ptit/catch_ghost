import { z } from 'zod';
import { ghostAbilities, type GhostCatalog } from '@da-hanh/shared';
import defaults from './ghosts.default.json' with { type: 'json' };
const positive = z.number().finite().positive();
const nonnegative = z.number().finite().nonnegative();
const unit = z.number().finite().min(0).max(1);
const key = z.string().regex(/^[a-z][a-z0-9.-]*$/);
export const ghostCatalogSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    contentVersion: key,
    tuning: z.strictObject({
      targetWeights: z.strictObject({
        distance: unit,
        noise: unit,
        artifact: unit,
        resonance: unit,
      }),
      utility: z.strictObject({
        target: positive,
        stimulus: positive,
        ability: positive,
        patrol: positive,
      }),
      darknessSpeedBoost: unit,
      maxStep: positive.max(0.1),
      activeLimit: z.number().int().min(1).max(64),
      spawnDistance: positive,
      spawnWarning: positive,
      alertSeconds: positive,
      windupSeconds: positive,
      recoverSeconds: positive,
      idleSeconds: positive,
      memorySeconds: positive,
      hearingMemory: positive,
      noiseTransmission: unit,
      retargetMargin: unit,
      attackRange: positive,
      attackDamage: positive,
      navTimeout: positive,
      nearDistance: positive,
      farDistance: positive,
      activeInterval: positive,
      nearInterval: positive,
      farInterval: positive,
      dormantInterval: positive,
      captureRange: positive,
      frequencyTolerance: unit,
      captureGain: positive,
      captureDecay: positive,
      captureGrace: nonnegative,
      weakenedAt: positive,
      capturableAt: positive,
      coherenceMax: positive,
    }),
    ghosts: z
      .array(
        z.strictObject({
          id: key,
          name: key,
          description: key,
          cue: key,
          ability: z.enum(ghostAbilities),
          color: z.string().regex(/^#[0-9a-f]{6}$/i),
          evidence: z
            .array(z.strictObject({ type: z.enum(['shape', 'cadence', 'residue']), code: key }))
            .length(3),
          senses: z.strictObject({
            visionRange: positive,
            fieldOfView: positive.max(360),
            hearingMultiplier: nonnegative,
            distanceRange: nonnegative,
            lightSensitivity: unit,
            artifactAttraction: nonnegative,
            anomalySensitivity: nonnegative,
          }),
          movement: z.strictObject({ patrol: positive, chase: positive }),
          abilityCooldown: positive,
          effectSeconds: positive,
          capture: z.strictObject({
            recipe: z.enum(['rolling', 'held', 'alternating']),
            frequency: unit,
            condition: z.enum([
              'quiet',
              'reflectionScanned',
              'disguiseRevealed',
              'lureExtinguished',
              'illuminated',
              'environmentStable',
            ]),
            threshold: positive,
          }),
        }),
      )
      .min(1),
    strings: z.strictObject({
      vi: z.record(key, z.string().min(1)),
      en: z.record(key, z.string().min(1)),
    }),
  })
  .superRefine((c, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: 'custom', message });
    const t = c.tuning;
    if (Math.abs(Object.values(t.targetWeights).reduce((a, b) => a + b, 0) - 1) > 1e-9)
      fail('Target weights must sum to one');
    if (!(
      t.utility.target > t.utility.stimulus &&
      t.utility.stimulus > t.utility.ability &&
      t.utility.ability > t.utility.patrol
    ))
      fail('Invalid utility priority');
    if (!(t.weakenedAt < t.capturableAt && t.capturableAt < t.coherenceMax))
      fail('Invalid capture thresholds');
    if (!(
      t.activeInterval <= t.nearInterval &&
      t.nearInterval <= t.farInterval &&
      t.farInterval <= t.dormantInterval &&
      t.nearDistance < t.farDistance
    ))
      fail('Invalid update tiers');
    if (t.memorySeconds < t.hearingMemory || t.spawnWarning < t.alertSeconds)
      fail('Invalid memory or spawn telegraph');
    if (new Set(c.ghosts.map((g) => g.id)).size !== c.ghosts.length) fail('Duplicate ghost ID');
    const evidence = new Set<string>();
    for (const g of c.ghosts) {
      if (new Set(g.evidence.map((e) => e.type)).size !== 3) fail('Duplicate evidence type');
      for (const e of g.evidence) {
        if (evidence.has(e.code)) fail('Duplicate evidence code');
        evidence.add(e.code);
      }
      for (const k of [g.name, g.description, g.cue])
        if (!c.strings.vi[k] || !c.strings.en[k]) fail(`Missing translation: ${k}`);
      if (g.capture.condition === 'illuminated' && g.capture.threshold > 1)
        fail('Impossible light threshold');
    }
  });
function freeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const v of Object.values(value)) freeze(v);
    Object.freeze(value);
  }
  return value;
}
export function loadGhostCatalog(value: unknown): GhostCatalog {
  return freeze(ghostCatalogSchema.parse(value));
}
export const ghostCatalog = loadGhostCatalog(defaults);
