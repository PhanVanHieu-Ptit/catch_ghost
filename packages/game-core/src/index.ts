import { AppError, type Disposable, type SimulationConfig, type Vector3 } from '@da-hanh/shared';

/** Rapier belongs in an adapter. Core owns no engine handles or browser resources. */
export interface PhysicsPort extends Disposable {
  step(deltaSeconds: number): void;
  raycast(origin: Vector3, direction: Vector3, maxDistance: number): Vector3 | null;
}

/** Input adapters translate devices into intentions, never authoritative coordinates. */
export interface InputIntent {
  readonly sequence: number;
  readonly moveX: number;
  readonly moveZ: number;
}

export interface StepResult {
  steps: number;
  alpha: number;
  droppedSeconds: number;
}

/** Caller supplies elapsed seconds and systems; no timers, DOM, rendering or transport. */
export class FixedStepRunner {
  private accumulator = 0;
  readonly stepSeconds: number;
  private readonly maxCatchupSteps: number;

  constructor(
    config: SimulationConfig,
    private readonly step: (seconds: number) => void,
  ) {
    if (
      !Number.isInteger(config.fixedStepHz) ||
      config.fixedStepHz < 1 ||
      config.fixedStepHz > 240 ||
      !Number.isInteger(config.maxCatchupSteps) ||
      config.maxCatchupSteps < 1 ||
      config.maxCatchupSteps > 20
    ) {
      throw new AppError('INVALID_TIMESTEP', 'Invalid fixed timestep configuration');
    }
    this.stepSeconds = 1 / config.fixedStepHz;
    this.maxCatchupSteps = config.maxCatchupSteps;
  }

  advance(elapsedSeconds: number, output?: StepResult): StepResult {
    if (!Number.isFinite(elapsedSeconds) || elapsedSeconds < 0) {
      throw new AppError('INVALID_DELTA', 'Elapsed seconds must be finite and non-negative');
    }
    const acceptedSeconds = Math.min(elapsedSeconds, this.stepSeconds * this.maxCatchupSteps);
    this.accumulator += acceptedSeconds;
    let steps = 0;
    while (this.accumulator + Number.EPSILON >= this.stepSeconds && steps < this.maxCatchupSteps) {
      this.step(this.stepSeconds);
      this.accumulator = Math.max(0, this.accumulator - this.stepSeconds);
      steps += 1;
    }
    const result = output ?? { steps: 0, alpha: 0, droppedSeconds: 0 };
    result.steps = steps;
    result.alpha = this.accumulator / this.stepSeconds;
    result.droppedSeconds = elapsedSeconds - acceptedSeconds;
    return result;
  }

  reset(): void {
    this.accumulator = 0;
  }
}

export * from './engine.js';
export * from './player.js';

export * from './interaction.js';
export * from './objects.js';
export * from './map/index.js';
export * from './artifacts/index.js';
export * from './ghosts/index.js';
export * from './resonance.js';
export * from './capture-bench.js';
export * from './anomaly.js';
export * from './anomaly-environment.js';
export * from './inventory.js';
export * from './inventory-bench.js';
export * from './missions.js';
export * from './mission-settlement.js';
export * from './characters.js';
export * from './base.js';
export * from './economy.js';
export * from './network.js';

export * from './cooperation.js';

export * from './content-rules.js';

export * from './story.js';
export * from './lite/layout.js';
export * from './lite/run.js';
