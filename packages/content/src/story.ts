import { missionCatalog } from './missions.js';
import { z } from 'zod';
import { gameModeIds, narrativeChannels, type StoryCatalog, type StorySave } from '@da-hanh/shared';
import defaults from './story.default.json' with { type: 'json' };
const id = z.string().min(1).max(100);
const amount = z.number().int().min(0).max(100000);
export const storyCatalogSchema = z
  .strictObject({
    version: id,
    chapters: z
      .array(
        z.strictObject({
          id,
          order: z.number().int().min(1).max(6),
          name: id,
          recap: id,
          prerequisite: id.nullable(),
          missions: z
            .array(
              z.strictObject({
                id,
                name: id,
                objectives: z
                  .array(
                    z.strictObject({
                      id,
                      label: z.strictObject({ vi: id, en: id }),
                      metric: z.enum(['story', 'research', 'artifactValue', 'secret']),
                      target: z.number().int().positive(),
                      required: z.boolean(),
                      hidden: z.literal(false),
                      withinSeconds: z.null(),
                      participants: z.literal(1),
                    }),
                  )
                  .min(1),
              }),
            )
            .length(2),
        }),
      )
      .length(6),
    entries: z
      .array(
        z.strictObject({
          id,
          chapterId: id,
          channel: z.enum(narrativeChannels),
          title: id,
          body: id,
          source: id,
          unlock: z.enum(['start', 'story', 'research', 'secret', 'artifact', 'complete']),
          lines: z.array(z.strictObject({ speaker: id, text: id })),
        }),
      )
      .min(36),
    modes: z
      .array(
        z.strictObject({
          id: z.enum(gameModeIds),
          name: id,
          description: id,
          missionId: id,
          gameplay: z.strictObject({
            deadlineSeconds: z.number().int().min(120).max(1800).nullable(),
            hazards: z.boolean(),
            hazardSeconds: z.number().positive().max(120),
            minimumHazardSeconds: z.number().positive().max(120),
            waveSeconds: z.number().min(10).nullable(),
            wavePressure: z.number().min(0).max(1),
          }),
          rewards: z.strictObject({
            economy: z.boolean(),
            progression: z.boolean(),
            salvage: z.boolean(),
            artifactFactor: z.number().min(0).max(2),
            waveCredits: amount,
            waveCreditCap: amount,
            contractBonus: amount,
            optionalBonus: amount,
            captureCredits: amount,
            captureResearch: amount,
            discoveryResearch: amount,
            failureResearchCap: amount,
            returnBonus: amount,
          }),
        }),
      )
      .length(7),
    strings: z.strictObject({
      vi: z.record(id, z.string().min(1)),
      en: z.record(id, z.string().min(1)),
    }),
  })
  .superRefine((c, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: 'custom', message });
    for (const ids of [
      c.chapters.map((v) => v.id),
      c.entries.map((v) => v.id),
      c.modes.map((v) => v.id),
      c.chapters.flatMap((v) => v.missions.map((m) => m.id)),
    ])
      if (new Set(ids).size !== ids.length) fail('Duplicate story/mode ID');
    const keys = ['story.controlDesk'].concat(
      c.chapters
        .flatMap((v) => [v.name, v.recap, ...v.missions.map((m) => m.name)])
        .concat(
          c.entries.flatMap((v) => [
            v.title,
            v.body,
            ...v.lines.flatMap((l) => [l.speaker, l.text]),
          ]),
        )
        .concat(c.modes.flatMap((v) => [v.name, v.description])),
    );
    for (const locale of ['vi', 'en'] as const)
      if (keys.some((k) => !c.strings[locale][k])) fail(`Missing ${locale} narrative translation`);
    const ordered = [...c.chapters].sort((a, b) => a.order - b.order);
    ordered.forEach((chapter, i) => {
      if (chapter.order !== i + 1 || chapter.prerequisite !== (ordered[i - 1]?.id ?? null))
        fail('Story must be a reachable, acyclic six-chapter chain');
      for (const channel of narrativeChannels)
        if (
          c.entries.filter((e) => e.chapterId === chapter.id && e.channel === channel).length !== 1
        )
          fail('Each chapter needs all six channels exactly once');
      for (const mission of chapter.missions) {
        for (const objective of mission.objectives) {
          const capacity =
            objective.metric === 'artifactValue'
              ? missionCatalog.artifacts.reduce((sum, a) => sum + a.value, 0)
              : missionCatalog.nodes.filter((n) => n.task === objective.metric).length;
          if (objective.target > capacity) fail('Unreachable story objective');
        }
        if (
          !mission.objectives.some((o) => o.required) ||
          new Set(mission.objectives.map((o) => o.id)).size !== mission.objectives.length
        )
          fail('Invalid story objectives');
      }
    });
    for (const entry of c.entries) {
      const triggers = {
        briefing: 'start',
        dialogue: 'start',
        researchLog: 'research',
        artifactMemory: 'artifact',
        environmentalClue: 'secret',
        archive: 'complete',
      };
      if (entry.unlock !== triggers[entry.channel]) fail('Invalid channel unlock source');
      if (!c.chapters.some((ch) => ch.id === entry.chapterId)) fail('Missing chapter reference');
      if ((entry.channel === 'dialogue') !== entry.lines.length > 0) fail('Invalid dialogue lines');
    }
    for (const mode of c.modes) {
      if (mode.gameplay.minimumHazardSeconds > mode.gameplay.hazardSeconds)
        fail('Invalid hazard floor');
      if (!missionCatalog.missions.some((m) => m.id === mode.missionId))
        fail('Missing mode mission reference');
      if (
        mode.id !== 'endless' &&
        (mode.gameplay.waveSeconds !== null ||
          mode.gameplay.wavePressure !== 0 ||
          mode.rewards.waveCredits !== 0 ||
          mode.rewards.waveCreditCap !== 0)
      )
        fail('Waves belong to endless mode');
      if (
        mode.id === 'endless' &&
        (mode.gameplay.waveSeconds === null ||
          mode.gameplay.deadlineSeconds !== null ||
          mode.rewards.waveCreditCap < mode.rewards.waveCredits)
      )
        fail('Invalid endless rules');
      if (
        ['training', 'relaxed'].includes(mode.id) &&
        (mode.gameplay.hazards || mode.gameplay.deadlineSeconds !== null)
      )
        fail('Safe modes need no hazards or deadline');
      if (
        ['custom', 'training', 'relaxed'].includes(mode.id) &&
        (mode.rewards.economy || mode.rewards.progression || mode.rewards.salvage)
      )
        fail('Sandbox modes cannot grant durable rewards');
    }
  });
export const storyCatalog: StoryCatalog = storyCatalogSchema.parse(defaults);
export const storySaveSchema = z.strictObject({
  schemaVersion: z.literal(1),
  contentVersion: id,
  completedMissions: z.array(id).max(12),
  unlockedEntries: z.array(id).max(36),
  readEntries: z.array(id).max(36),
  dialogue: z.strictObject({ entryId: id, line: z.number().int().nonnegative() }).nullable(),
});
/** Validate references and ordered progress before restoring; never silently reset a bad save. */
export function parseStorySave(input: unknown, catalog: StoryCatalog = storyCatalog): StorySave {
  const save = storySaveSchema.parse(input);
  if (save.contentVersion !== catalog.version) throw new Error('Incompatible story content');
  const missions = [...catalog.chapters]
    .sort((a, b) => a.order - b.order)
    .flatMap((c) => c.missions);
  for (const list of [save.completedMissions, save.unlockedEntries, save.readEntries])
    if (new Set(list).size !== list.length) throw new Error('Duplicate story progress');
  if (save.completedMissions.some((m, i) => missions[i]?.id !== m))
    throw new Error('Unordered story progress');
  const accessible = new Set(
    catalog.chapters
      .filter(
        (c) =>
          !c.prerequisite ||
          catalog.chapters
            .find((p) => p.id === c.prerequisite)!
            .missions.every((m) => save.completedMissions.includes(m.id)),
      )
      .map((c) => c.id),
  );
  if (
    save.unlockedEntries.some((id) => {
      const e = catalog.entries.find((e) => e.id === id);
      return (
        !e ||
        !accessible.has(e.chapterId) ||
        (e.unlock === 'complete' &&
          !catalog.chapters
            .find((c) => c.id === e.chapterId)!
            .missions.every((m) => save.completedMissions.includes(m.id)))
      );
    }) ||
    save.readEntries.some((id) => !save.unlockedEntries.includes(id))
  )
    throw new Error('Invalid archive ownership');
  if (save.dialogue) {
    const entry = catalog.entries.find((e) => e.id === save.dialogue!.entryId);
    if (
      !entry ||
      !save.unlockedEntries.includes(entry.id) ||
      !entry.lines.length ||
      save.dialogue.line >= entry.lines.length
    )
      throw new Error('Invalid dialogue cursor');
  }
  return save;
}
