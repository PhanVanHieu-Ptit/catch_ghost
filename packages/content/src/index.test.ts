import { expect, it } from 'vitest';
import {
  defaultSimulationConfig,
  simulationConfigSchema,
  prototypeDefinition,
  prototypeSchema,
} from './index.js';

it('accepts the technical baseline and rejects unsafe timestep configuration', () => {
  expect(simulationConfigSchema.parse(defaultSimulationConfig).fixedStepHz).toBe(30);
  for (const fixedStepHz of [0, -1, NaN, Infinity, 241]) {
    expect(simulationConfigSchema.safeParse({ fixedStepHz, maxCatchupSteps: 5 }).success).toBe(
      false,
    );
  }
  expect(simulationConfigSchema.safeParse({ fixedStepHz: 30, maxCatchupSteps: 0 }).success).toBe(
    false,
  );
});

it('rejects an invalid prototype before a partial physics world can be created', () => {
  expect(prototypeSchema.safeParse(prototypeDefinition).success).toBe(true);
  expect(prototypeSchema.safeParse({ ...prototypeDefinition, gravity: -1 }).success).toBe(false);
  expect(
    prototypeSchema.safeParse({
      ...prototypeDefinition,
      entities: [...prototypeDefinition.entities, prototypeDefinition.entities[0]],
    }).success,
  ).toBe(false);
  expect(
    prototypeSchema.safeParse({
      ...prototypeDefinition,
      entities: prototypeDefinition.entities.filter((entity) => entity.id !== 'door'),
    }).success,
  ).toBe(false);
  expect(
    prototypeSchema.safeParse({
      ...prototypeDefinition,
      entities: prototypeDefinition.entities.map((entity) => ({ ...entity, size: [0, 1, 1] })),
    }).success,
  ).toBe(false);
});

it('rejects impossible movement, stance and stamina tuning', () => {
  for (const controller of [
    { ...prototypeDefinition.controller, sprintSpeed: 1 },
    { ...prototypeDefinition.controller, crouchHalfHeight: 0.7 },
    { ...prototypeDefinition.controller, sprintDrain: 0 },
    { ...prototypeDefinition.controller, sprintRecovery: 101 },
    { ...prototypeDefinition.controller, hardLoad: 10 },
    { ...prototypeDefinition.controller, maxSlopeDegrees: 60, slideSlopeDegrees: 45 },
  ])
    expect(prototypeSchema.safeParse({ ...prototypeDefinition, controller }).success).toBe(false);
});

it('rejects invalid object mass, roles, device capacity and recovery bounds', () => {
  for (const objects of [
    { ...prototypeDefinition.objects, maxAcceleration: -1 },
    { ...prototypeDefinition.objects, maxSpeed: Infinity },
    { ...prototypeDefinition.objects, recoverySeconds: 0 },
    { ...prototypeDefinition.objects, boundsMax: prototypeDefinition.objects.boundsMin },
  ])
    expect(prototypeSchema.safeParse({ ...prototypeDefinition, objects }).success).toBe(false);
  const sample = prototypeDefinition.entities.find((e) => e.id === 'pickup')!;
  for (const cargo of [
    undefined,
    { ...sample.cargo!, weight: 60 },
    { ...sample.cargo!, durability: 0 },
    { ...sample.cargo!, carriers: 2, twoHanded: false },
  ]) {
    expect(
      prototypeSchema.safeParse({
        ...prototypeDefinition,
        entities: prototypeDefinition.entities.map((e) =>
          e.id === 'pickup' ? { ...e, cargo } : e,
        ),
      }).success,
    ).toBe(false);
  }
});
