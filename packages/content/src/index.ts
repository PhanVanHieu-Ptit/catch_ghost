import type { SimulationConfig } from '@da-hanh/shared';
import { z } from 'zod';
import defaults from './runtime.default.json' with { type: 'json' };

export const simulationConfigSchema = z.strictObject({
  fixedStepHz: z.number().int().min(1).max(240),
  maxCatchupSteps: z.number().int().min(1).max(20),
});

/** Technical baseline from the proposed GDD, not a loader for the full design catalog. */
export const defaultSimulationConfig: Readonly<SimulationConfig> = Object.freeze(
  simulationConfigSchema.parse(defaults),
);

import prototype from './prototype.json' with { type: 'json' };

const triple = z.tuple([z.number().finite(), z.number().finite(), z.number().finite()]);
export const prototypeSchema = z
  .strictObject({
    speed: z.number().positive().max(10),
    reach: z.number().positive().max(5),
    gravity: z.number().positive().max(30),
    doorSpeed: z.number().positive().max(10),
    doorLift: z.number().positive().max(5),
    eyeOffset: z.number().positive().max(1),
    playerRadius: z.number().positive().max(1),
    playerHalfHeight: z.number().positive().max(1),
    entities: z
      .array(
        z.strictObject({
          id: z.string().min(1),
          kind: z.enum(['solid', 'door', 'door-switch', 'pickup', 'start', 'end', 'player']),
          position: triple,
          size: triple.refine((values) => values.every((value) => value > 0)),
          color: z.string().regex(/^#[0-9a-f]{6}$/i),
        }),
      )
      .min(1),
  })
  .superRefine((config, ctx) => {
    const ids = config.entities.map((entity) => entity.id);
    if (new Set(ids).size !== ids.length)
      ctx.addIssue({ code: 'custom', message: 'Duplicate entity ID' });
    for (const kind of ['player', 'door', 'pickup', 'start', 'end']) {
      if (
        config.entities.filter((entity) => entity.kind === kind && entity.id === kind).length !== 1
      )
        ctx.addIssue({ code: 'custom', message: `Missing unique ${kind}` });
    }
  });

/** Technical sandbox tuning, separate from proposed mission balance. */
export const prototypeDefinition = prototypeSchema.parse(prototype);
