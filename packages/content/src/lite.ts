import { z } from 'zod';
import type { LiteConfig } from '@da-hanh/shared';
import defaults from './lite.default.json' with { type: 'json' };
import { artifactCatalog } from './artifacts.js';
import { ghostCatalog } from './ghosts.js';

const positive = z.number().finite().positive();
const triple = z.tuple([z.number().finite(), z.number().finite(), z.number().finite()]);
const pair = z.tuple([z.number().finite(), z.number().finite()]);
const id = z.string().regex(/^[a-z][a-z0-9_.-]*$/);
const color = z.string().regex(/^#[0-9a-f]{6}$/i);
const box = z.strictObject({
  id,
  kind: z.enum(['wall', 'cover', 'door']),
  position: triple,
  size: z.tuple([positive, positive, positive]),
  color,
});
const kit = z.strictObject({
  slots: z.number().int().min(1).max(6),
  maxWeight: positive,
  noiseMultiplier: positive.max(1),
});
export const liteConfigSchema = z
  .strictObject({
    version: id,
    fixedStepHz: z.number().int().min(10).max(60),
    runtime: z
      .strictObject({
        maxCatchupSteps: z.number().int().min(1).max(20),
        hudHz: z.number().int().min(1).max(60),
      })
      .default({ maxCatchupSteps: 5, hudHz: 10 }),
    world: z
      .strictObject({
        doorLift: positive,
        doorClearanceX: positive,
        doorClearanceZ: positive,
        dropHeight: positive,
        lootSize: z.tuple([positive, positive, positive]),
        hidingSize: z.tuple([positive, positive, positive]),
        switchSize: z.tuple([positive, positive, positive]),
        switchOffset: triple,
        exitSize: z.tuple([positive, positive, positive]),
      })
      .default({
        doorLift: 3.6,
        doorClearanceX: 0.4,
        doorClearanceZ: 0.65,
        dropHeight: 0.55,
        lootSize: [0.5, 0.7, 0.5],
        hidingSize: [0.25, 1.4, 0.25],
        switchSize: [0.28, 0.4, 0.24],
        switchOffset: [-1.3, -0.55, 0.25],
        exitSize: [1.2, 1.4, 0.4],
      }),
    deadlineSeconds: positive.max(1800),
    health: positive.max(1000),
    quota: positive,
    reach: positive.max(3),
    channelDrift: positive.max(0.5),
    dropDistance: positive.max(2),
    unlitVisibility: z.number().min(0).max(1),
    glowVisibility: z.number().min(0).max(1),
    pickupSeconds: positive,
    extractionSeconds: positive,
    extractionRadius: positive.max(3),
    hideSeconds: positive,
    batteryDrain: positive,
    damageGrace: positive,
    movement: z.strictObject({
      walkSpeed: positive,
      sprintSpeed: positive,
      crouchSpeed: positive,
      softLoad: positive,
      hardLoad: positive,
      minLoadSpeed: positive.max(1),
    }),
    noise: z.strictObject({
      walk: positive,
      sprint: positive,
      crouch: positive,
      door: positive,
      pickup: positive,
      drop: positive,
      expiry: positive,
      pulseSeconds: positive,
    }),
    enemy: z.strictObject({
      definitionId: id,
      visionRange: positive,
      patrolSpeed: positive,
      chaseSpeed: positive,
      attackDamage: positive,
      windupSeconds: positive,
      alertSeconds: positive,
      wakeSeconds: positive,
      spawnDistance: positive,
      hearingMultiplier: positive,
      memorySeconds: positive,
      radius: positive,
      height: positive,
    }),
    kits: z.strictObject({ carrier: kit, quiet: kit }),
    artifacts: z
      .array(
        z.strictObject({
          definitionId: id,
          value: positive,
          weight: positive,
          behavior: z.enum(['rattle', 'glow', 'quiet']),
          color,
        }),
      )
      .length(3),
    map: z.strictObject({
      player: triple,
      exit: triple,
      floor: box,
      boxes: z.array(box).max(64),
      hiding: z
        .array(z.strictObject({ id, position: triple }))
        .min(1)
        .max(8),
      lootSockets: z.array(triple).min(6).max(20),
      ghostSockets: z.array(pair).min(1).max(8),
      navigation: z.strictObject({ min: pair, max: pair, spacing: positive.min(1) }),
    }),
  })
  .superRefine((c, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: 'custom', message });
    if (
      c.movement.crouchSpeed > c.movement.walkSpeed ||
      c.movement.walkSpeed > c.movement.sprintSpeed ||
      c.movement.softLoad >= c.movement.hardLoad
    )
      fail('Inconsistent motor tuning');
    if (!ghostCatalog.ghosts.some((g) => g.id === c.enemy.definitionId))
      fail('Unknown ghost runtime ID');
    for (const a of c.artifacts)
      if (!artifactCatalog.artifacts.some((d) => d.id === a.definitionId))
        fail(`Unknown artifact runtime ID: ${a.definitionId}`);
    const ids = [
      c.map.floor.id,
      ...c.map.boxes.map((b) => b.id),
      ...c.map.hiding.map((h) => h.id),
      ...c.artifacts.map((a) => a.definitionId),
    ];
    if (new Set(ids).size !== ids.length) fail('Duplicate Lite ID');
    if (c.map.floor.id !== 'floor' || c.map.floor.kind !== 'wall') fail('Invalid floor identity');
    if (!c.map.boxes.some((b) => b.kind === 'door')) fail('A Lite entry needs a door');
    for (const b of c.map.boxes)
      if (!b.id.startsWith(`${b.kind}.`)) fail('Geometry ID must match kind');
    for (const h of c.map.hiding) if (!h.id.startsWith('hide.')) fail('Invalid hiding marker ID');
    if (c.artifacts.length !== new Set(c.artifacts.map((a) => a.definitionId)).size)
      fail('Duplicate artifact ID');
    if (new Set(c.map.lootSockets.map((p) => p.join(','))).size !== c.map.lootSockets.length)
      fail('Duplicate loot socket');
    // Two copies of each type are deployed. Enumerate feasible cargo instead of assuming sum(value) fits a bag.
    const loot = [...c.artifacts, ...c.artifacts];
    for (const k of Object.values(c.kits)) {
      let best = 0;
      for (let bits = 0; bits < 1 << loot.length; bits++) {
        const selected = loot.filter((_, i) => bits & (1 << i));
        if (selected.length <= k.slots && selected.reduce((s, a) => s + a.weight, 0) <= k.maxWeight)
          best = Math.max(
            best,
            selected.reduce((s, a) => s + a.value, 0),
          );
      }
      if (best < c.quota || k.maxWeight > c.movement.hardLoad) fail('Quota unreachable with kit');
    }
    const nav = c.map.navigation;
    if (nav.min.some((n, i) => n >= nav.max[i]!)) fail('Invalid navigation bounds');
    if (
      ((nav.max[0] - nav.min[0]) / nav.spacing + 1) *
        ((nav.max[1] - nav.min[1]) / nav.spacing + 1) >
      400
    )
      fail('Navigation budget exceeded');
  });
export const liteConfig: LiteConfig = liteConfigSchema.parse(defaults);
