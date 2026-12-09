import { z } from 'zod';
import { missionTypes, type MissionCatalog } from '@da-hanh/shared';
import defaults from './missions.default.json' with { type: 'json' };
const id = z.string().min(1).max(80);
const positive = z.number().finite().positive();
const credits = z.number().int().nonnegative().max(1000000);
const label = z.strictObject({ vi: id, en: id });
export const missionCatalogSchema = z
  .strictObject({
    version: id,
    rules: z.strictObject({
      deadlineSeconds: positive.max(3600),
      travelSeconds: positive,
      taskSeconds: positive,
      depositSeconds: positive,
      launchHoldSeconds: positive,
      countdownSeconds: positive,
      disconnectGraceSeconds: positive,
      bleedoutSeconds: positive,
      reviveSeconds: positive,
      hazardSeconds: positive,
      contractBonus: credits,
      optionalBonus: credits,
      maxOptionalBonuses: z.number().int().min(0).max(10),
      captureCredits: credits,
      captureResearch: credits,
      discoveryResearch: z.number().int().positive(),
      failureResearchCap: credits,
      returnBonus: credits,
      difficulty: z.strictObject({
        guided: z.literal(1),
        standard: z.literal(1),
        unstable: positive.max(3),
      }),
    }),
    missions: z
      .array(
        z.strictObject({
          id,
          type: z.enum(missionTypes),
          name: label,
          training: z.boolean(),
          objectives: z
            .array(
              z.strictObject({
                id,
                label,
                metric: z.enum([
                  'artifactValue',
                  'spirits',
                  'research',
                  'secret',
                  'transport',
                  'stabilization',
                  'support',
                  'story',
                ]),
                target: z.number().int().positive(),
                required: z.boolean(),
                hidden: z.boolean(),
                withinSeconds: positive.nullable(),
                participants: z.number().int().min(1).max(4),
              }),
            )
            .min(1),
        }),
      )
      .min(1),
    nodes: z
      .array(
        z.strictObject({
          id,
          name: label,
          links: z.array(id),
          task: z.enum(['research', 'secret', 'stabilization', 'support', 'story']).nullable(),
          hazard: z.boolean(),
        }),
      )
      .min(1),
    extractionNode: id,
    ghostNode: id,
    artifacts: z
      .array(z.strictObject({ id, nodeId: id, value: credits, special: z.boolean() }))
      .min(1),
  })
  .superRefine((c, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: 'custom', message });
    const unique = (ids: string[]) => new Set(ids).size === ids.length;
    const nodes = new Set(c.nodes.map((n) => n.id));
    if (
      !unique([...nodes]) ||
      !unique(c.nodes.map((n) => n.id)) ||
      !unique(c.missions.map((m) => m.id)) ||
      !unique(c.artifacts.map((a) => a.id))
    )
      fail('Duplicate IDs');
    if (!nodes.has(c.extractionNode) || !nodes.has(c.ghostNode)) fail('Missing mission sockets');
    for (const n of c.nodes)
      if (
        n.links.some((l) => !nodes.has(l) || !c.nodes.find((v) => v.id === l)?.links.includes(n.id))
      )
        fail('Invalid graph edge');
    const visited = new Set<string>();
    const queue = [c.extractionNode];
    while (queue.length) {
      const node = queue.shift()!;
      if (visited.has(node)) continue;
      visited.add(node);
      queue.push(
        ...(c.nodes.find((n) => n.id === node)?.links ?? []).filter((n) => !visited.has(n)),
      );
    }
    if (visited.size !== nodes.size) fail('Unreachable mission node');
    for (const a of c.artifacts) if (!nodes.has(a.nodeId)) fail('Missing artifact socket');
    for (const m of c.missions) {
      if (!unique(m.objectives.map((o) => o.id)) || !m.objectives.some((o) => o.required))
        fail('Invalid objectives');
      for (const o of m.objectives) {
        if (o.required && (o.participants !== 1 || o.hidden))
          fail('Required objectives must be visible and solo viable');
        if (o.withinSeconds !== null && o.withinSeconds > c.rules.deadlineSeconds)
          fail('Objective exceeds deadline');
        if (o.metric === 'artifactValue' && o.target > c.artifacts.reduce((s, a) => s + a.value, 0))
          fail('Unreachable quota');
      }
    }
  });
export const missionCatalog: MissionCatalog = missionCatalogSchema.parse(defaults);
