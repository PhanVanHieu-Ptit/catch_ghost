import { z } from 'zod';
import { characterRoles, type CharacterCatalog, type CharacterProfile } from '@da-hanh/shared';
import { inventoryCatalog } from './inventory.js';
import defaults from './characters.default.json' with { type: 'json' };

const id = z.string().min(1).max(160);
const integer = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const ratio = z.number().finite().min(0).max(0.2);
const effect = z.enum(['travel', 'drain', 'research', 'deposit', 'cooldown', 'duration']);
const requirement = z.strictObject({
  level: integer.min(1),
  researchRank: integer,
  mastery: integer,
  achievement: id.nullable(),
});
const curve = z.array(integer).min(2).max(100);
export const characterCatalogSchema = z
  .strictObject({
    version: id,
    powerCap: ratio,
    levelXp: curve,
    masteryXp: curve,
    researchRanks: z.array(z.strictObject({ threshold: integer, name: id })).min(1),
    pointsPerLevel: integer.min(1).max(10),
    respec: z.strictObject({ credits: integer, refundRatio: z.number().finite().min(0).max(1) }),
    rewards: z.strictObject({
      successXp: integer,
      withdrawalXp: integer,
      optionalXp: integer,
      maxOptional: integer.max(10),
      masteryRatio: z.number().finite().min(0).max(1),
      maxXpPerMission: integer.min(1),
    }),
    achievements: z.array(
      z.strictObject({
        id,
        name: id,
        description: id,
        metric: z.enum(['successes', 'extractions', 'discoveries', 'roleDiversity']),
        target: integer.min(1),
      }),
    ),
    roles: z
      .array(
        z.strictObject({
          id: z.enum(characterRoles),
          name: id,
          description: id,
          stats: z.strictObject({
            batteryCapacity: z.number().finite().positive().max(100),
            travelMultiplier: z.literal(1),
            researchMultiplier: z.literal(1),
            depositMultiplier: z.literal(1),
          }),
          passive: z.strictObject({ name: id, description: id, effect, reduction: ratio }),
          active: z.strictObject({
            name: id,
            description: id,
            kind: z.enum(['trail', 'battery', 'focus', 'steady']),
            durationSeconds: z.number().finite().min(0).max(60),
            cooldownSeconds: z.number().finite().min(10).max(600),
            power: z.number().finite().min(0).max(100),
          }),
          equipment: z.array(id).min(1),
          unlock: requirement,
          skills: z
            .array(
              z.strictObject({
                id,
                name: id,
                description: id,
                effect,
                values: z.array(ratio).min(1).max(5),
                costs: z
                  .array(z.strictObject({ credits: integer, points: integer.min(1) }))
                  .min(1)
                  .max(5),
                requires: id.nullable(),
                unlock: requirement,
              }),
            )
            .min(2),
          cosmetics: z
            .array(
              z.strictObject({
                id,
                name: id,
                color: z.string().regex(/^#[0-9a-f]{6}$/i),
                unlock: requirement,
              }),
            )
            .min(1),
        }),
      )
      .length(4),
    strings: z.strictObject({ vi: z.record(id, id), en: z.record(id, id) }),
  })
  .superRefine((c, ctx) => {
    const fail = (path: (string | number)[], message: string) =>
      ctx.addIssue({ code: 'custom', path, message });
    const unique = (ids: string[]) => new Set(ids).size === ids.length;
    const ascending = (v: readonly number[]) =>
      v[0] === 0 && v.every((n, i) => i === 0 || n > v[i - 1]!);
    for (const key of ['levelXp', 'masteryXp'] as const)
      if (!ascending(c[key])) fail([key], 'Curve must start at zero and strictly increase');
    if (!ascending(c.researchRanks.map((r) => r.threshold)))
      fail(['researchRanks'], 'Ranks must start at zero and strictly increase');
    if (!unique(c.roles.map((r) => r.id)) || !unique(c.achievements.map((a) => a.id)))
      fail(['roles'], 'Duplicate ID');
    const achievements = new Set(c.achievements.map((a) => a.id));
    const keys = [
      ...c.researchRanks.map((r) => r.name),
      ...c.achievements.flatMap((a) => [a.name, a.description]),
    ];
    const ids: string[] = [];
    const checkRequirement = (u: z.infer<typeof requirement>, path: (string | number)[]) => {
      if (
        u.level > c.levelXp.length ||
        u.mastery >= c.masteryXp.length ||
        u.researchRank >= c.researchRanks.length ||
        (u.achievement && !achievements.has(u.achievement))
      )
        fail(path, 'Unreachable requirement');
    };
    c.roles.forEach((r, i) => {
      const path = ['roles', i];
      keys.push(
        r.name,
        r.description,
        r.passive.name,
        r.passive.description,
        r.active.name,
        r.active.description,
      );
      if (r.unlock.level !== 1 || r.unlock.researchRank || r.unlock.mastery || r.unlock.achievement)
        fail([...path, 'unlock'], 'All initial roles must be available at baseline');
      if (
        r.passive.effect !==
          (
            {
              scout: 'travel',
              technician: 'drain',
              researcher: 'research',
              carrier: 'deposit',
            } as const
          )[r.id] ||
        r.active.kind !==
          (
            {
              scout: 'trail',
              technician: 'battery',
              researcher: 'focus',
              carrier: 'steady',
            } as const
          )[r.id]
      )
        fail(path, 'Role effect/kind mismatch');
      if (
        r.passive.reduction > c.powerCap ||
        (r.active.kind === 'battery' ? r.active.power / r.stats.batteryCapacity : r.active.power) >
          c.powerCap
      )
        fail(path, 'Power exceeds cap');
      if (r.active.kind !== 'battery' && r.active.durationSeconds <= 0)
        fail([...path, 'active'], 'Timed ability needs a duration');
      if (
        r.active.cooldownSeconds * (1 - c.powerCap) <=
        r.active.durationSeconds * (1 + c.powerCap)
      )
        fail([...path, 'active'], 'Active cannot have permanent uptime');
      if (r.equipment.some((e) => !inventoryCatalog.items.some((item) => item.id === e)))
        fail([...path, 'equipment'], 'Unknown equipment');
      r.skills.forEach((s, j) => {
        ids.push(s.id);
        keys.push(s.name, s.description);
        checkRequirement(s.unlock, [...path, 'skills', j, 'unlock']);
        if (
          s.values.length !== s.costs.length ||
          s.values.some((v, k) => k > 0 && v <= s.values[k - 1]!)
        )
          fail([...path, 'skills', j], 'Ranks must increase with matching costs');
        if (![r.passive.effect, 'cooldown', 'duration'].includes(s.effect))
          fail([...path, 'skills', j, 'effect'], 'Skill cannot change another role effect');
        const seen = new Set([s.id]);
        let next = s.requires;
        while (next) {
          const parent = r.skills.find((v) => v.id === next);
          if (!parent || seen.has(next)) {
            fail([...path, 'skills', j, 'requires'], 'Invalid or cyclic prerequisite');
            break;
          }
          seen.add(next);
          next = parent.requires;
        }
      });
      r.cosmetics.forEach((v, j) => {
        ids.push(v.id);
        keys.push(v.name);
        checkRequirement(v.unlock, [...path, 'cosmetics', j, 'unlock']);
      });
      const first = r.cosmetics[0]!.unlock;
      if (first.level !== 1 || first.researchRank || first.mastery || first.achievement)
        fail([...path, 'cosmetics'], 'Baseline cosmetic must be free');
    });
    if (!unique(ids)) fail(['roles'], 'Skill/cosmetic IDs must be globally unique');
    for (const locale of ['vi', 'en'] as const)
      for (const key of keys)
        if (!c.strings[locale][key]) fail(['strings', locale, key], 'Missing translation');
  });
export const characterCatalog: CharacterCatalog = characterCatalogSchema.parse(defaults);

const roleNumbers = z.strictObject({
  scout: integer,
  technician: integer,
  researcher: integer,
  carrier: integer,
});
const roleCosmetics = z.strictObject({ scout: id, technician: id, researcher: id, carrier: id });
export const characterProfileSchema = z.strictObject({
  schemaVersion: z.literal(1),
  configVersion: id,
  revision: integer,
  selectedRole: z.enum(characterRoles),
  xp: integer,
  research: integer,
  credits: integer,
  mastery: roleNumbers,
  skills: z.record(id, integer.min(1)),
  cosmetics: roleCosmetics,
  achievements: z.array(id),
  counters: z.strictObject({
    successes: integer,
    extractions: integer,
    discoveries: integer,
    roles: z.array(z.enum(characterRoles)),
  }),
  settledMissions: z.array(id),
  paidDiscoveries: z.array(id),
});
/** Shape validation is followed by semantic validation in CharacterProgression.restore. */
export function parseCharacterProfile(input: unknown): CharacterProfile {
  return characterProfileSchema.parse(input);
}
