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
