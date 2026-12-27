import { z } from 'zod';
import type { MiniConfig } from '@da-hanh/shared';
import defaults from './mini2d.default.json' with { type: 'json' };
const positive = z.number().finite().positive();
const point = z.strictObject({
  x: z.number().finite().nonnegative(),
  y: z.number().finite().nonnegative(),
});
const rect = z.strictObject({
  id: z.string().min(1),
  x: z.number().finite().nonnegative(),
  y: z.number().finite().nonnegative(),
  w: positive,
  h: positive,
});
export const mini2dConfigSchema = z
  .strictObject({
    version: z.string().min(1),
    fixedStepHz: z.number().int().min(10).max(60),
    hudHz: z.number().int().min(1).max(30),
    seconds: positive.max(600),
    slots: z.number().int().min(1).max(5),
    health: z.number().int().min(1).max(5),
    reach: positive.max(100),
    radius: positive.max(40),
    walkSpeed: positive,
    sprintSpeed: positive,
    heavySpeedFactor: positive.max(1),
    lanternLightFactor: positive.min(1).max(3),
    staminaDrain: positive,
    staminaRegen: positive,
    damageGrace: positive,
    hideSeconds: positive.max(20),
    extractionSeconds: positive.max(10),
    grid: positive.max(48),
    map: z.strictObject({
      width: positive,
      height: positive,
      spawn: point,
      exit: point,
      safe: rect,
      walls: z.array(rect).min(4),
      hiding: z.array(point.extend({ id: z.string().min(1) })),
    }),
    relics: z
      .array(
        z.strictObject({
          kind: z.enum(['bell', 'ticket', 'cup']),
          value: positive,
          behavior: z.enum(['noise', 'glow', 'heavy']),
          position: point,
        }),
      )
      .min(3),
    ghosts: z
      .array(
        z.strictObject({
          id: z.string().min(1),
          kind: z.enum(['bell', 'lantern']),
          patrol: z.array(point).min(2),
          speed: positive,
          chaseSpeed: positive,
          sight: positive,
          hearing: positive,
          wake: positive,
          warning: positive,
          memory: positive,
        }),
      )
      .min(1)
      .max(4),
  })
  .superRefine((c, ctx) => {
    if (c.sprintSpeed < c.walkSpeed || c.slots > c.relics.length)
      ctx.addIssue({ code: 'custom', message: 'Invalid movement or unreachable objective' });
    const ids = [...c.map.walls, ...c.map.hiding, ...c.ghosts].map((x) => x.id);
    if (new Set(ids).size !== ids.length)
      ctx.addIssue({ code: 'custom', message: 'Duplicate world ID' });
    for (const p of [
      c.map.spawn,
      c.map.exit,
      ...c.map.hiding,
      ...c.relics.map((r) => r.position),
      ...c.ghosts.flatMap((g) => g.patrol),
    ])
      if (p.x > c.map.width || p.y > c.map.height)
        ctx.addIssue({ code: 'custom', message: 'Point outside world' });
  });
export const mini2dConfig: MiniConfig = mini2dConfigSchema.parse(defaults);
