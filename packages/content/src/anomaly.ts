import { z } from 'zod';
import {
  anomalyEventTypes,
  anomalySources,
  type AnomalyTuning,
  type AnomalySite,
} from '@da-hanh/shared';
import defaults from './anomaly.default.json' with { type: 'json' };
import site from './anomaly-site.default.json' with { type: 'json' };
const nonnegative = z.number().finite().min(0);
const positive = z.number().finite().positive();
const profile = z.strictObject({ gain: positive.max(3), pressure: positive.max(3) });
export const anomalyTuningSchema = z
  .strictObject({
    version: z.string().min(1),
    initial: nonnegative.max(99),
    thresholds: z.tuple([z.literal(25), z.literal(50), z.literal(75), z.literal(100)]),
    explorationPerSecond: nonnegative.max(10),
    sourceDeltas: z.record(z.enum(anomalySources), z.number().finite().min(-100).max(100)),
    sourceCooldown: positive.max(120),
    effects: z.strictObject({
      outageLight: positive.min(0.25).max(1),
      awakenedLoad: positive.min(1).max(1.5),
      ghostHearing: positive.min(1).max(2),
    }),
    director: z.strictObject({
      interval: positive.max(60),
      globalCooldown: positive.max(120),
      budget: positive.max(100),
      refillPerSecond: positive.max(10),
      maxConcurrent: z.number().int().min(1).max(4),
      partyPressure: nonnegative.max(1),
      progressPressure: nonnegative.max(2),
    }),
    difficulty: z.strictObject({ guided: profile, standard: profile, unstable: profile }),
    events: z
      .array(
        z.strictObject({
          type: z.enum(anomalyEventTypes),
          minValue: nonnegative.max(99),
          minProgress: nonnegative.max(1),
          weight: positive.max(100),
          cost: positive,
          cooldown: positive.max(600),
          telegraph: positive.min(1).max(30),
          duration: positive.max(120),
        }),
      )
      .length(anomalyEventTypes.length),
  })
  .superRefine((c, ctx) => {
    if (new Set(c.events.map((e) => e.type)).size !== anomalyEventTypes.length)
      ctx.addIssue({ code: 'custom', message: 'Every event type must occur exactly once' });
    if (c.events.some((e) => e.cost > c.director.budget))
      ctx.addIssue({ code: 'custom', message: 'Event cost exceeds budget capacity' });
    for (const key of anomalySources) {
      const relief = key === 'ghostCaptured' || key === 'anchorActivated';
      if (relief ? c.sourceDeltas[key] >= 0 : c.sourceDeltas[key] <= 0)
        ctx.addIssue({ code: 'custom', message: `Invalid source direction: ${key}` });
    }
  });
export const anomalyTuning: AnomalyTuning = anomalyTuningSchema.parse(defaults);
export const anomalySiteSchema = z
  .strictObject({
    rooms: z
      .array(
        z.strictObject({
          id: z.string().min(1),
          x: z.number().finite(),
          y: z.number().finite(),
          mandatory: z.boolean(),
          secret: z.boolean(),
          anchor: z.boolean(),
        }),
      )
      .min(1),
    links: z.array(
      z.strictObject({
        id: z.string().min(1),
        from: z.string(),
        to: z.string(),
        kind: z.enum(['path', 'door', 'corridor', 'secret']),
        alternative: z.string().nullable(),
      }),
    ),
    extraction: z.string(),
    artifacts: z.array(
      z.strictObject({ id: z.string(), room: z.string(), weight: positive.max(15) }),
    ),
    ghosts: z.array(z.strictObject({ id: z.string(), room: z.string() })),
  })
  .superRefine((s, ctx) => {
    const rooms = new Set(s.rooms.map((r) => r.id));
    const links = new Set(s.links.map((e) => e.id));
    const ids = [...s.rooms, ...s.links, ...s.artifacts, ...s.ghosts].map((v) => v.id);
    if (
      new Set(ids).size !== ids.length ||
      !rooms.has(s.extraction) ||
      s.links.some(
        (e) =>
          !rooms.has(e.from) ||
          !rooms.has(e.to) ||
          e.from === e.to ||
          (e.alternative !== null && (!rooms.has(e.alternative) || e.kind !== 'corridor')) ||
          (e.kind === 'corridor' && e.alternative === null),
      ) ||
      [...s.artifacts, ...s.ghosts].some((e) => !rooms.has(e.room)) ||
      s.rooms.some((r) => r.secret && r.mandatory) ||
      links.size !== s.links.length
    )
      ctx.addIssue({ code: 'custom', message: 'Invalid anomaly site references/identities' });
  });
export const anomalyLabSite: AnomalySite = anomalySiteSchema.parse(site);
