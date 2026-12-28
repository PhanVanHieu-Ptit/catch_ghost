import type { SimulationConfig } from '@da-hanh/shared';
export * from './multiplayer.js';
export * from './maps.js';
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
export const objectTuningSchema = z
  .strictObject({
    holdDistance: z.number().min(0.7).max(2),
    spring: z.number().positive().max(100),
    damping: z.number().positive().max(40),
    maxAcceleration: z.number().positive().max(100),
    maxSpeed: z.number().positive().max(8),
    maxAngularSpeed: z.number().positive().max(6),
    rotationStep: z
      .number()
      .positive()
      .max(Math.PI / 4),
    maxStretch: z.number().positive().max(5),
    pairDistance: z.number().positive().max(4),
    blockedReleaseSeconds: z.number().positive().max(5),
    recoverySeconds: z.number().positive().max(5),
    impactThreshold: z.number().positive().max(20),
    impactDamage: z.number().positive().max(50),
    impactCooldown: z.number().min(0.1).max(3),
    carryDrainPerKg: z.number().nonnegative().max(5),
    boundsMin: triple,
    boundsMax: triple,
  })
  .refine(
    (c) => c.maxStretch > c.holdDistance && c.boundsMin.every((v, i) => v < c.boundsMax[i]!),
    'Inconsistent object bounds/stretch',
  );
const cargoSchema = z
  .strictObject({
    weight: z.number().positive().max(100),
    durability: z.number().positive().max(1000),
    carriers: z.union([z.literal(1), z.literal(2)]),
    twoHanded: z.boolean(),
    label: z.enum(['sampleName', 'heavyName', 'pairName']),
    information: z.enum(['sampleInfo', 'heavyInfo', 'pairInfo']),
  })
  .refine((c) => c.carriers !== 2 || c.twoHanded, 'Pair cargo needs both hands');
export const prototypeSchema = z
  .strictObject({
    controller: playerConfigSchema,
    objects: objectTuningSchema,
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
          audioSurface: z.enum(['concrete', 'metal', 'wood', 'water']).optional(),
          kind: z.enum([
            'solid',
            'door',
            'door-switch',
            'pickup',
            'device',
            'start',
            'end',
            'player',
          ]),
          position: triple,
          size: triple.refine((values) => values.every((value) => value > 0)),
          cargo: cargoSchema.optional(),
          device: z
            .strictObject({
              battery: z.number().positive().max(1000),
              useCost: z.number().positive().max(1000),
            })
            .refine((d) => d.useCost <= d.battery, 'Device use exceeds capacity')
            .optional(),
          color: z.string().regex(/^#[0-9a-f]{6}$/i),
        }),
      )
      .min(1),
  })
  .superRefine((config, ctx) => {
    if (config.controller.crouchHalfHeight >= config.playerHalfHeight)
      ctx.addIssue({ code: 'custom', message: 'Crouch must reduce capsule height' });
    for (const entity of config.entities) {
      if (
        (entity.kind === 'pickup') !== Boolean(entity.cargo) ||
        (entity.kind === 'device') !== Boolean(entity.device)
      )
        ctx.addIssue({
          code: 'custom',
          message: `Missing or incompatible cargo/device: ${entity.id}`,
        });
      if (
        entity.cargo &&
        entity.position.some(
          (v, i) =>
            v - entity.size[i]! / 2 < config.objects.boundsMin[i]! ||
            v + entity.size[i]! / 2 > config.objects.boundsMax[i]!,
        )
      )
        ctx.addIssue({ code: 'custom', message: `Cargo socket outside bounds: ${entity.id}` });
      if (entity.cargo && entity.cargo.weight / entity.cargo.carriers > config.controller.hardLoad)
        ctx.addIssue({ code: 'custom', message: `Uncarryable mass: ${entity.id}` });
    }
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
export * from './artifacts.js';
export * from './ghosts.js';
export * from './capture.js';
export * from './anomaly.js';
export * from './inventory.js';
export * from './missions.js';
export * from './characters.js';
export * from './base.js';
export * from './economy.js';

export * from './cooperation.js';

export * from './story.js';
export * from './lite.js';
export * from './mini2d.js';
export {
  mini2dStory,
  mini2dStorySchema,
  mini2dStorySaveSchema,
  parseMiniStorySave,
} from './mini2d-story.js';
