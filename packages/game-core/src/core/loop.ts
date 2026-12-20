import { AppError, type SimulationConfig } from '@da-hanh/shared';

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

/** One render clock feeds bounded fixed ticks; renderer receives interpolation alpha. */
export class GameLoop {
  private readonly runner: FixedStepRunner;
  private readonly result: StepResult = { steps: 0, alpha: 0, droppedSeconds: 0 };
  private disposed = false;
  paused = false;
  droppedSeconds = 0;
  constructor(config: SimulationConfig, update: (seconds: number) => void) {
    this.runner = new FixedStepRunner(config, update);
  }
  advance(delta: number): number {
    if (this.disposed || this.paused) return 1;
    this.runner.advance(delta, this.result);
    this.droppedSeconds += this.result.droppedSeconds;
    return this.result.alpha;
  }
  dispose(): void {
    this.disposed = true;
    this.paused = true;
    this.runner.reset();
  }
  setPaused(value: boolean): void {
    if (this.disposed) return;
    this.paused = value;
    this.runner.reset();
  }
}
