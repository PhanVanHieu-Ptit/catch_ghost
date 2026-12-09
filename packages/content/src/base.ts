import { z } from 'zod';
import type { BaseState, BaseCatalog, BaseAction } from '@da-hanh/shared';
import defaults from './base.default.json' with { type: 'json' };
import { ghostCatalog } from './ghosts.js';
import { missionCatalog } from './missions.js';
const id = z.string().min(1).max(160);
const integer = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const positive = z.number().finite().positive().max(10000);
const area = z.enum([
  'operations',
  'vault',
  'research',
  'habitat',
  'workshop',
  'rest',
  'simulation',
  'archives',
]);
const triple = z.tuple([z.number().finite(), z.number().finite(), z.number().finite()]);
const unique = <T>(values: T[]) => new Set(values).size === values.length;
const ids = z.array(id).refine(unique);
export const baseCatalogSchema = z
  .strictObject({
    version: id,
    missionIds: ids,
    rules: z.strictObject({
      displaySlots: integer.min(1).max(8),
      initialCredits: integer,
      initialMaterials: integer,
      initialCapacity: integer.min(1),
      maxComfort: positive,
      minimumComfort: integer,
      initialComfort: integer,
      careGain: positive,
      careActions: integer,
      expeditionLoss: integer,
      researchComfort: integer,
      researchCost: integer,
      assistantMultiplier: positive,
      materialsPerReturn: integer,
    }),
    areas: z
      .array(
        z.strictObject({
          id: area,
          name: id,
          position: triple,
          color: z.string().regex(/^#[a-f\d]{6}$/i),
          initial: z.boolean(),
        }),
      )
      .length(8),
    upgrades: z.array(
      z.strictObject({
        id,
        name: id,
        area,
        credits: integer,
        researchRequired: integer,
        requires: id.nullable(),
        effect: z.enum(['area', 'capacity', 'research']),
        value: positive,
      }),
    ),
    projects: z.array(
      z.strictObject({
        id,
        name: id,
        speciesId: id,
        workSeconds: positive,
        credits: integer,
        reward: integer,
        clue: id,
      }),
    ),
    recipes: z.array(
      z.strictObject({
        id,
        name: id,
        projectId: id.nullable(),
        materials: integer,
        credits: integer,
        output: id,
        quantity: integer.min(1),
      }),
    ),
    decorations: z.array(
      z.strictObject({ id, name: id, color: z.string().regex(/^#[a-f\d]{6}$/i) }),
    ),
    sockets: z.array(z.strictObject({ id, area, position: triple })),
    starterSpecies: id,
    starterArtifact: id,
    strings: z.strictObject({ vi: z.record(id, id), en: z.record(id, id) }),
  })
  .superRefine((c, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: 'custom', message });
    for (const list of [c.areas, c.upgrades, c.projects, c.recipes, c.decorations, c.sockets])
      if (!unique(list.map((x) => x.id))) fail('Duplicate ID');
    const r = c.rules;
    if (!(
      r.minimumComfort <= r.initialComfort &&
      r.initialComfort <= r.maxComfort &&
      r.researchCost <= r.researchComfort &&
      r.researchComfort <= r.maxComfort &&
      r.minimumComfort + r.careActions * r.careGain >= r.researchComfort
    ))
      fail('Invalid comfort / care recovery bounds');
    if (
      c.projects.some((p) => !ghostCatalog.ghosts.some((g) => g.id === p.speciesId)) ||
      !c.projects.some((p) => p.speciesId === c.starterSpecies)
    )
      fail('Unknown species');
    if (c.missionIds.some((id) => !missionCatalog.missions.some((m) => m.id === id)))
      fail('Unknown mission');
    if (c.recipes.some((r) => r.projectId && !c.projects.some((p) => p.id === r.projectId)))
      fail('Unknown project');
    for (const u of c.upgrades) {
      const seen = new Set([u.id]);
      let next = u.requires;
      while (next) {
        const ref = c.upgrades.find((v) => v.id === next);
        if (!ref || seen.has(next)) {
          fail('Invalid upgrade dependency');
          break;
        }
        seen.add(next);
        next = ref.requires;
      }
    }
    for (const key of [...c.areas, ...c.upgrades, ...c.projects, ...c.recipes, ...c.decorations]
      .map((v) => v.name)
      .concat(c.projects.map((p) => p.clue)))
      if (!c.strings.vi[key] || !c.strings.en[key]) fail('Missing translation');
  });
export const baseCatalog: BaseCatalog = baseCatalogSchema.parse(defaults);
const rotation = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]);
export const baseActionSchema: z.ZodType<BaseAction> = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('upgrade'), id }),
  ...(['care', 'activate', 'archive'] as const).map((type) =>
    z.strictObject({ type: z.literal(type), speciesId: id }),
  ),
  z.strictObject({ type: z.literal('research'), id, assistant: id.nullable() }),
  z.strictObject({ type: z.literal('craft'), id }),
  z.strictObject({ type: z.literal('decorate'), decorationId: id, socketId: id, rotation }),
  z.strictObject({ type: z.literal('removeDecoration'), socketId: id }),
  z.strictObject({ type: z.literal('display'), artifactId: id, slot: integer }),
  z.strictObject({ type: z.literal('selectMission'), id }),
]);
export const baseStateSchema = z
  .strictObject({
    version: z.literal(1),
    contentVersion: z.literal(baseCatalog.version),
    revision: integer,
    credits: integer,
    materials: integer,
    totalResearch: integer,
    upgrades: ids,
    habitats: z.array(
      z.strictObject({
        speciesId: id,
        active: z.boolean(),
        comfort: z
          .number()
          .finite()
          .min(baseCatalog.rules.minimumComfort)
          .max(baseCatalog.rules.maxComfort),
        careActions: integer.max(baseCatalog.rules.careActions),
        researched: z.boolean(),
      }),
    ),
    artifacts: ids,
    displays: z.array(
      z.strictObject({ artifactId: id, slot: integer.max(baseCatalog.rules.displaySlots - 1) }),
    ),
    projects: z.array(
      z.strictObject({
        id,
        progress: z.number().finite().nonnegative(),
        completed: z.boolean(),
        assistant: id.nullable(),
      }),
    ),
    activeProject: id.nullable(),
    equipment: z.record(id, integer),
    decorations: z.array(z.strictObject({ decorationId: id, socketId: id, rotation })),
    selectedMission: id,
    settledMissions: ids,
    trainingCompletions: integer,
  })
  .superRefine((s, ctx) => {
    const c = baseCatalog;
    const fail = () => ctx.addIssue({ code: 'custom', message: 'Inconsistent base save' });
    const known = (list: string[], defs: { id: string }[]) =>
      list.every((id) => defs.some((d) => d.id === id));
    const unlocked = (areaId: string) =>
      c.areas.some((a) => a.id === areaId && a.initial) ||
      c.upgrades.some((u) => u.area === areaId && u.effect === 'area' && s.upgrades.includes(u.id));
    if (!known(s.upgrades, c.upgrades) || !c.missionIds.includes(s.selectedMission)) fail();
    for (const id of s.upgrades) {
      const u = c.upgrades.find((u) => u.id === id);
      if (
        u &&
        ((u.requires && !s.upgrades.includes(u.requires)) || s.totalResearch < u.researchRequired)
      )
        fail();
    }
    const capacity = Math.max(
      c.rules.initialCapacity,
      ...c.upgrades
        .filter((u) => u.effect === 'capacity' && s.upgrades.includes(u.id))
        .map((u) => u.value),
    );
    if (
      !unique(s.habitats.map((h) => h.speciesId)) ||
      s.habitats.filter((h) => h.active).length > capacity ||
      s.habitats.some((h) => !c.projects.some((p) => p.speciesId === h.speciesId))
    )
      fail();
    if (s.projects.length !== c.projects.length || !unique(s.projects.map((p) => p.id))) fail();
    for (const p of s.projects) {
      const d = c.projects.find((d) => d.id === p.id),
        h = s.habitats.find((h) => h.speciesId === d?.speciesId);
      if (
        !d ||
        p.progress > d.workSeconds ||
        (p.completed && p.progress !== d.workSeconds) ||
        (!p.completed && d && p.progress >= d.workSeconds) ||
        (p.completed && !h?.researched) ||
        (p.assistant && !s.habitats.some((h) => h.speciesId === p.assistant))
      )
        fail();
      if (!p.completed && p.id !== s.activeProject && (p.progress !== 0 || p.assistant !== null))
        fail();
    }
    for (const h of s.habitats)
      if (
        h.researched !==
        s.projects.some(
          (p) => p.completed && c.projects.find((d) => d.id === p.id)?.speciesId === h.speciesId,
        )
      )
        fail();
    if (s.activeProject) {
      const p = s.projects.find((p) => p.id === s.activeProject),
        d = c.projects.find((p) => p.id === s.activeProject);
      if (
        !p ||
        p.completed ||
        !s.habitats.some((h) => h.active && h.speciesId === d?.speciesId) ||
        (p.assistant && !s.habitats.some((h) => h.active && h.speciesId === p.assistant))
      )
        fail();
    }
    if (
      !unique(s.displays.map((d) => d.slot)) ||
      !unique(s.displays.map((d) => d.artifactId)) ||
      s.displays.some((d) => !s.artifacts.includes(d.artifactId))
    )
      fail();
    if (
      s.artifacts.some(
        (id) => id !== c.starterArtifact && !missionCatalog.artifacts.some((a) => a.id === id),
      )
    )
      fail();
    if (
      Object.keys(s.equipment).some(
        (id) =>
          !c.recipes.some(
            (r) =>
              r.output === id &&
              (!r.projectId || s.projects.some((p) => p.id === r.projectId && p.completed)),
          ),
      )
    )
      fail();
    if (
      !unique(s.decorations.map((d) => d.socketId)) ||
      !unique(s.decorations.map((d) => d.decorationId)) ||
      s.decorations.some(
        (d) =>
          !c.decorations.some((v) => v.id === d.decorationId) ||
          !c.sockets.some((v) => v.id === d.socketId && unlocked(v.area)),
      )
    )
      fail();
    if (s.trainingCompletions > 0 && !unlocked('simulation')) fail();
  });
export function parseBaseState(value: unknown): BaseState {
  return baseStateSchema.parse(value);
}
