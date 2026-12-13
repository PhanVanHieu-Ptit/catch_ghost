import { z } from 'zod';
import { contentPackSchema, packAssetsSchema, type ContentPack, type PackAsset } from './schema.js';
export interface ContentBindings {
  readonly maps: readonly string[];
  readonly ghosts: readonly string[];
  readonly artifacts: readonly string[];
  readonly equipment: readonly string[];
  readonly roles: readonly string[];
  readonly missions: readonly string[];
  readonly events: readonly string[];
  readonly decorations: readonly string[];
}
export const contentTargets = Object.freeze({
  maps: 6,
  ghosts: 24,
  artifacts: 100,
  equipment: 20,
  roles: 4,
  regularMissions: 40,
  storyMissions: 12,
  events: 30,
  decorations: 50,
});
export class ContentValidationError extends Error {
  constructor(readonly issues: readonly string[]) {
    super(issues.join('\n'));
    this.name = 'ContentValidationError';
  }
}
const groups = [
  'maps',
  'ghosts',
  'artifacts',
  'equipment',
  'roles',
  'missions',
  'events',
  'decorations',
] as const;
export function contentCounts(packs: readonly ContentPack[]) {
  const count = (group: (typeof groups)[number]) => packs.reduce((n, p) => n + p[group].length, 0);
  return {
    maps: count('maps'),
    ghosts: count('ghosts'),
    artifacts: count('artifacts'),
    equipment: count('equipment'),
    roles: count('roles'),
    regularMissions: packs.flatMap((p) => p.missions).filter((m) => m.kind === 'regular').length,
    storyMissions: packs.flatMap((p) => p.missions).filter((m) => m.kind === 'story').length,
    events: count('events'),
    decorations: count('decorations'),
  };
}
function freeze<T>(v: T): T {
  if (v && typeof v === 'object') {
    for (const child of Object.values(v)) freeze(child);
    Object.freeze(v);
  }
  return v;
}
/** Ordered transaction: no partial catalog is returned if any pack fails. */
export function loadPackAssets(input: unknown): readonly PackAsset[] {
  return freeze(packAssetsSchema.parse(input));
}
export function loadContentPacks(
  rawPacks: readonly unknown[],
  rawAssets: unknown,
  bindings: ContentBindings,
  complete = false,
): readonly ContentPack[] {
  const packs = z.array(contentPackSchema).min(1).parse(rawPacks);
  const assets: PackAsset[] = packAssetsSchema.parse(rawAssets);
  const issues: string[] = [];
  const fail = (path: string, message: string) => issues.push(`${path}: ${message}`);
  const assetIds = new Set<string>();
  for (const asset of assets) {
    if (assetIds.has(asset.id)) fail(asset.id, 'Duplicate asset ID');
    assetIds.add(asset.id);
  }
  const entities = new Map<string, { group: (typeof groups)[number]; pack: string }>();
  const packIds = new Set<string>();
  const dependencyClosure = new Map<string, Set<string>>();
  const factOwners = new Map<string, string>();
  const facts = new Map<string, ContentPack['facts'][number]>();
  const strings = { vi: new Set<string>(), en: new Set<string>() };
  const rules = new Set<string>(),
    evidence = new Set<string>();
  const ghostSignatures = new Set<string>();
  const tiers = ['guided', 'standard', 'unstable'];
  const signature = (conditions: readonly { fact: string; op: string }[]) =>
    conditions
      .map((p) => `${p.fact}:${p.op}`)
      .sort()
      .join('|');
  for (const pack of packs) {
    if (packIds.has(pack.id)) fail(pack.id, 'Duplicate pack ID');
    if (pack.requires.some((id) => !packIds.has(id)))
      fail(pack.id, 'Missing or unordered pack dependency');
    const allowedPacks = new Set([
      pack.id,
      ...pack.requires.flatMap((id) => [...(dependencyClosure.get(id) ?? [])]),
    ]);
    dependencyClosure.set(pack.id, allowedPacks);
    packIds.add(pack.id);
    for (const locale of ['vi', 'en'] as const)
      for (const key of Object.keys(pack.strings[locale])) {
        if (strings[locale].has(key))
          fail(`${pack.id}.strings.${locale}.${key}`, 'Duplicate translation key');
        strings[locale].add(key);
      }
    const text = (key: string) => {
      for (const locale of ['vi', 'en'] as const)
        if (!strings[locale].has(key)) fail(`${pack.id}.${key}`, `Missing ${locale} translation`);
    };
    for (const fact of pack.facts) {
      if (facts.has(fact.id)) fail(fact.id, 'Duplicate fact ID');
      if (fact.min >= fact.max) fail(fact.id, 'Invalid fact bounds');
      text(fact.description);
      facts.set(fact.id, fact);
      factOwners.set(fact.id, pack.id);
    }
    for (const group of groups)
      for (const entry of pack[group]) {
        if (entities.has(entry.id)) fail(entry.id, 'Duplicate content ID');
        entities.set(entry.id, { group, pack: pack.id });
        if (!assetIds.has(entry.assetId)) fail(entry.id, `Missing asset: ${entry.assetId}`);
        if (entry.runtimeId !== null && !bindings[group].includes(entry.runtimeId))
          fail(entry.id, `Unknown runtime binding: ${entry.runtimeId}`);
        text(entry.name);
        text(entry.description);
      }
    const ref = (id: string, group: (typeof groups)[number], path: string) => {
      if (entities.get(id)?.group !== group) fail(path, `Invalid ${group} reference: ${id}`);
      else if (!allowedPacks.has(entities.get(id)!.pack))
        fail(path, `Reference requires undeclared pack: ${id}`);
    };
    const predicates = (
      list: readonly { fact: string; op: string; value: number }[],
      path: string,
    ) => {
      const bounds = new Map<string, [number, number]>();
      for (const p of list) {
        const fact = facts.get(p.fact);
        if (!fact) {
          fail(path, `Unknown fact: ${p.fact}`);
          continue;
        }
        if (!allowedPacks.has(factOwners.get(p.fact)!))
          fail(path, `Fact requires undeclared pack: ${p.fact}`);
        if (p.value < fact.min || p.value > fact.max)
          fail(path, `Fact threshold out of range: ${p.fact}`);
        const bound = bounds.get(p.fact) ?? [fact.min, fact.max];
        if (p.op !== 'lte') bound[0] = Math.max(bound[0], p.value);
        if (p.op !== 'gte') bound[1] = Math.min(bound[1], p.value);
        bounds.set(p.fact, bound);
        if (bound[0] > bound[1]) fail(path, `Contradictory conditions: ${p.fact}`);
      }
    };
    const rule = (r: ContentPack['events'][number]['rule']) => {
      if (rules.has(r.id)) fail(r.id, 'Duplicate rule ID');
      rules.add(r.id);
      predicates(r.when, r.id);
      if (r.effects.some((e) => e.seconds > r.cooldownSeconds))
        fail(r.id, 'Effect overlaps its own cooldown');
    };
    for (const map of pack.maps) {
      const areas = new Set(map.kit.requiredAreas);
      if (new Set(map.kit.requiredAreas).size !== map.kit.requiredAreas.length)
        fail(map.id, 'Duplicate map area');
      if (map.kit.id !== `${map.id}-expansion`) fail(map.id, 'Kit identity mismatch');
      for (const s of map.storytelling) {
        if (!areas.has(s.areaId)) fail(map.id, 'Unknown storytelling area');
        text(s.clue);
      }
      for (const room of map.kit.rooms) text(room.labelKey);
      text(map.visual.materials);
      map.visual.landmarks.forEach(text);
      for (const m of map.mechanics) {
        text(m.description);
        rule(m.rule);
      }
      for (const e of map.ecology) {
        ref(e.ghostId, 'ghosts', map.id);
        if (!areas.has(e.habitat)) fail(map.id, 'Unknown habitat');
        for (const id of [...e.preyIds, ...e.avoidsIds]) {
          ref(id, 'ghosts', map.id);
          if (id === e.ghostId) fail(map.id, 'Self ecology relationship');
        }
        if (e.preyIds.some((id) => e.avoidsIds.includes(id)))
          fail(map.id, 'Conflicting ecology relationship');
      }
      if (new Set(map.ecology.map((e) => e.ghostId)).size !== map.ecology.length)
        fail(map.id, 'Duplicate ecology resident');
      for (const l of map.loot) ref(l.artifactId, 'artifacts', map.id);
      if (new Set(map.loot.map((l) => l.artifactId)).size !== map.loot.length)
        fail(map.id, 'Duplicate loot entry');
      for (const id of map.eventIds) ref(id, 'events', map.id);
      if (
        map.ecology.some(
          (e) => !pack.ghosts.some((g) => g.id === e.ghostId && g.mapId === map.id),
        ) ||
        map.loot.some(
          (l) => !pack.artifacts.some((a) => a.id === l.artifactId && a.mapId === map.id),
        ) ||
        map.eventIds.some((id) => !pack.events.some((e) => e.id === id && e.mapId === map.id))
      )
        fail(map.id, 'Map population belongs to another map');
      for (const [field, values, expected] of [
        ['lootTable', map.kit.lootTable, map.loot.map((l) => l.artifactId)],
        ['ghostTable', map.kit.ghostTable, map.ecology.map((e) => e.ghostId)],
        ['eventTable', map.kit.eventTable, map.eventIds],
      ] as const)
        if (
          values.length !== expected.length ||
          new Set(values).size !== values.length ||
          values.some((id) => !expected.includes(id))
        )
          fail(map.id, `Kit ${field} differs from catalog`);
      for (const [i, d] of map.difficulty.entries()) {
        if (d.id !== tiers[i]) fail(map.id, 'Difficulty tiers must be ordered');
        if (d.maxActiveGhosts > map.ecology.length || d.eventBudget > map.eventIds.length)
          fail(map.id, 'Difficulty exceeds content capacity');
        const prev = map.difficulty[i - 1];
        if (
          prev &&
          (d.maxActiveGhosts < prev.maxActiveGhosts ||
            d.pressurePerMinute < prev.pressurePerMinute ||
            d.eventBudget < prev.eventBudget)
        )
          fail(map.id, 'Difficulty progression regresses');
        if (!map.loot.some((l) => tiers.indexOf(l.minTier) <= i)) fail(map.id, 'Tier has no loot');
        if (d.unlockAfter) ref(d.unlockAfter, 'missions', map.id);
      }
      if (new Set(map.extractions.map((e) => e.id)).size !== map.extractions.length)
        fail(map.id, 'Duplicate extraction ID');
      if (!map.extractions.some((e) => e.fallback && e.when.length === 0))
        fail(map.id, 'Unconditional solo extraction fallback required');
      for (const e of map.extractions) {
        text(e.name);
        predicates(e.when, e.id);
        if (!areas.has(e.areaId)) fail(e.id, 'Unknown extraction area');
      }
    }
    for (const ghost of pack.ghosts) {
      ref(ghost.mapId, 'maps', ghost.id);
      text(ghost.behavior);
      text(ghost.counterplay);
      text(ghost.capture.explanation);
      if (new Set(ghost.evidence.map((e) => e.channel)).size !== 3)
        fail(ghost.id, 'Three different evidence channels required');
      for (const e of ghost.evidence) {
        if (evidence.has(e.id)) fail(e.id, 'Duplicate evidence ID');
        evidence.add(e.id);
        text(e.description);
      }
      ghost.rules.forEach(rule);
      predicates(ghost.capture.when, ghost.id);
      // Ignore colors, names and numeric tuning when detecting mechanical clones.
      const s = `${ghost.rules
        .map(
          (r) =>
            signature(r.when) +
            '/' +
            r.effects
              .map((e) => `${e.kind}:${e.target}`)
              .sort()
              .join('|'),
        )
        .sort()
        .join(';')}=>${signature(ghost.capture.when)}`;
      if (ghostSignatures.has(s)) fail(ghost.id, 'Mechanical ghost clone');
      ghostSignatures.add(s);
    }
    for (const a of pack.artifacts) {
      ref(a.mapId, 'maps', a.id);
      text(a.handling);
      a.rules.forEach(rule);
    }
    for (const e of pack.equipment) {
      text(e.purpose);
      text(e.limitation);
      e.rules.forEach(rule);
    }
    for (const r of pack.roles) text(r.specialty);
    for (const e of pack.events) {
      ref(e.mapId, 'maps', e.id);
      text(e.warning);
      text(e.response);
      rule(e.rule);
      if (e.rule.warningSeconds < e.minimumWarningSeconds)
        fail(e.id, 'Event effect precedes warning');
    }
    for (const d of pack.decorations)
      if (d.unlockMissionId) ref(d.unlockMissionId, 'missions', d.id);
    for (const mission of pack.missions) {
      ref(mission.mapId, 'maps', mission.id);
      text(mission.briefing);
      text(mission.resolution);
      for (const id of mission.prerequisites) ref(id, 'missions', mission.id);
      if (!mission.objectives.some((o) => o.required && o.kind === 'extract'))
        fail(mission.id, 'Required extraction objective missing');
      if (new Set(mission.objectives.map((o) => o.id)).size !== mission.objectives.length)
        fail(mission.id, 'Duplicate objective ID');
      for (const o of mission.objectives) {
        text(o.description);
        if (o.required && o.participants !== 1)
          fail(mission.id, 'Required objective must be solo viable');
        if (o.kind === 'recover') {
          ref(o.targetId, 'artifacts', o.id);
          const loot = pack.maps
            .find((m) => m.id === mission.mapId)
            ?.loot.find((l) => l.artifactId === o.targetId);
          if (
            !loot ||
            loot.maxPerRun < o.count ||
            tiers.indexOf(loot.minTier) > tiers.indexOf(mission.tier)
          )
            fail(o.id, 'Unreachable mission loot');
        } else if (o.kind === 'capture' || o.kind === 'identify') {
          ref(o.targetId, 'ghosts', o.id);
          if (
            !pack.maps
              .find((m) => m.id === mission.mapId)
              ?.ecology.some((e) => e.ghostId === o.targetId) ||
            o.count !== 1
          )
            fail(o.id, 'Unavailable mission species');
        } else {
          ref(o.targetId, 'maps', o.id);
          if (o.targetId !== mission.mapId || o.count !== 1) fail(o.id, 'Invalid map objective');
        }
      }
    }
  }
  const missions = packs.flatMap((p) => p.missions);
  const visited = new Set<string>(),
    visiting = new Set<string>();
  const visit = (id: string) => {
    if (visiting.has(id)) {
      fail(id, 'Mission prerequisite cycle');
      return;
    }
    if (visited.has(id)) return;
    visiting.add(id);
    for (const dep of missions.find((m) => m.id === id)?.prerequisites ?? []) visit(dep);
    visiting.delete(id);
    visited.add(id);
  };
  missions.forEach((m) => visit(m.id));
  const counts = contentCounts(packs);
  for (const [key, target] of Object.entries(contentTargets)) {
    const actual = counts[key as keyof typeof counts];
    if ((complete && actual !== target) || actual > target)
      fail(key, `Expected ${complete ? '' : 'at most '}${target}, received ${actual}`);
  }
  if (issues.length) throw new ContentValidationError(issues);
  return freeze(packs);
}
