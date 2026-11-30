import { describe, expect, it } from 'vitest';
import { FixedStepRunner } from './index.js';

const config = { fixedStepHz: 30, maxCatchupSteps: 5 };
describe('fixed timestep', () => {
  it('advances the same simulation for different render frame rates', () => {
    const run = (fps: number) => {
      let simulatedSeconds = 0;
      const runner = new FixedStepRunner(config, (dt) => {
        simulatedSeconds += dt;
      });
      for (let i = 0; i < fps; i += 1) runner.advance(1 / fps);
      return simulatedSeconds;
    };
    expect(run(30)).toBeCloseTo(1);
    expect(run(144)).toBeCloseTo(run(30));
  });
  it('caps catch-up after a background tab and preserves interpolation remainder', () => {
    let ticks = 0;
    const runner = new FixedStepRunner(config, () => {
      ticks += 1;
    });
    runner.advance(1 / 60);
    const result = runner.advance(60);
    expect(ticks).toBe(5);
    expect(result.alpha).toBeCloseTo(0.5);
    expect(result.droppedSeconds).toBeCloseTo(60 - 5 / 30);
    runner.reset();
    expect(runner.advance(0).alpha).toBe(0);
  });
  it('rejects invalid deltas and configurations before invoking systems', () => {
    const runner = new FixedStepRunner(config, () => {
      throw new Error('must not step');
    });
    for (const delta of [-1, NaN, Infinity]) expect(() => runner.advance(delta)).toThrow();
    expect(() => new FixedStepRunner({ ...config, fixedStepHz: 0 }, () => {})).toThrow();
  });
});
