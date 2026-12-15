import { describe, expect, it } from 'vitest';
import { AdaptiveResolution } from './adaptiveResolution.js';
function run(controller: AdaptiveResolution, fps: number, seconds: number) {
  const changes: number[] = [];
  for (let i = 0; i < fps * seconds; i++) {
    const dpr = controller.sample(1 / fps);
    if (dpr !== null) changes.push(dpr);
  }
  return changes;
}
describe('adaptive resolution', () => {
  it('requires sustained slow frames, respects bounds and recovers more slowly', () => {
    const controller = new AdaptiveResolution(1.5, 60);
    expect(run(controller, 25, 2)).toEqual([]);
    expect(run(controller, 25, 3)).toEqual([1.4]);
    run(controller, 25, 60);
    expect(controller.dpr).toBe(0.65);
    expect(run(controller, 60, 4)).toEqual([]);
    expect(run(controller, 60, 7)).toEqual([0.7]);
    run(controller, 60, 240);
    expect(controller.dpr).toBe(1.5);
  });
  it('stays stable around a 30 FPS target and discards suspension spikes', () => {
    const controller = new AdaptiveResolution(1, 30);
    expect(run(controller, 30, 60)).toEqual([]);
    for (const value of [NaN, Infinity, 10, -1, 0]) expect(controller.sample(value)).toBeNull();
    expect(controller.dpr).toBe(1);
    expect(run(controller, 20, 2)).toEqual([]);
    controller.sample(10);
    expect(run(controller, 20, 2)).toEqual([]);
    run(controller, 20, 10);
    expect(controller.dpr).toBeLessThan(1);
  });
});

it('never rounds fractional device pixel density above the hardware/preset cap', () => {
  const controller = new AdaptiveResolution(0.666, 60);
  run(controller, 20, 20);
  const changes = run(controller, 60, 120);
  expect(changes.every((dpr) => dpr >= 0.65 && dpr <= 0.666)).toBe(true);
  expect(controller.dpr).toBe(0.666);
});
