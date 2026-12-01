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
export const playerConfigSchema = z
  .strictObject({
    walkSpeed: z.number().positive().max(10),
    sprintSpeed: z.number().positive().max(15),
    crouchSpeed: z.number().positive().max(10),
    jumpSpeed: z.number().positive().max(10),
    terminalSpeed: z.number().positive().max(50),
    maxStamina: z.number().positive().max(1000),
    sprintDrain: z.number().positive().max(1000),
    staminaRegen: z.number().positive().max(1000),
    regenDelay: z.number().nonnegative().max(10),
    sprintRecovery: z.number().positive(),
    crouchHalfHeight: z.number().positive().max(1),
    maxSlopeDegrees: z.number().min(1).max(80),
    slideSlopeDegrees: z.number().min(1).max(85),
    stepHeight: z.number().positive().max(0.5),
    stepWidth: z.number().positive().max(1),
    groundSnap: z.number().positive().max(0.5),
    softLoad: z.number().nonnegative(),
    hardLoad: z.number().positive(),
    minLoadSpeed: z.number().positive().max(1),
    stride: z.number().positive().max(3),
    cameraResponse: z.number().positive().max(60),
    thirdPersonDistance: z.number().positive().max(5),
    cameraRadius: z.number().min(0.08).max(0.3),
    bobAmplitude: z.number().nonnegative().max(0.05),
  })
  .refine(
    (c) =>
      c.crouchSpeed <= c.walkSpeed &&
      c.walkSpeed <= c.sprintSpeed &&
      c.sprintRecovery <= c.maxStamina &&
      c.softLoad < c.hardLoad &&
      c.maxSlopeDegrees <= c.slideSlopeDegrees,
    'Inconsistent player tuning',
  );
export const prototypeSchema = z
  .strictObject({
    controller: playerConfigSchema,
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
    if (config.controller.crouchHalfHeight >= config.playerHalfHeight)
      ctx.addIssue({ code: 'custom', message: 'Crouch must reduce capsule height' });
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
