import { expect, it } from 'vitest';
import { defaultSimulationConfig, simulationConfigSchema } from './index.js';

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
