import { describe, expect, it } from 'vitest';
import { approach, qualityPresets, resolveVisuals, visualDefaults } from './visual.js';
describe('visual accessibility and budgets', () => {
  it('reduces decoration and cost without changing gameplay or hiding signals', () => {
    expect(qualityPresets.low.lights).toBeLessThan(qualityPresets.high.lights);
    expect(qualityPresets.low.particles).toBeLessThan(qualityPresets.high.particles);
    expect(qualityPresets.low.bloom).toBe(false);
    expect(qualityPresets.high.lights).toBeLessThanOrEqual(3);
    expect(qualityPresets.low.particles).toBeGreaterThan(0);
  });
  it('system motion reduction always wins over camera shake and preserves flash preference', () => {
    expect(resolveVisuals({ ...visualDefaults, cameraShake: true }, true)).toMatchObject({
      reducedMotion: true,
      cameraShake: false,
      reducedFlashes: true,
    });
    expect(
      resolveVisuals({ ...visualDefaults, cameraShake: true, reducedMotion: true }),
    ).toMatchObject({ cameraShake: false });
    expect(resolveVisuals({ ...visualDefaults, cameraShake: true })).toMatchObject({
      cameraShake: true,
    });
  });
  it('door presentation converges identically across render rates, freezes and never overshoots', () => {
    for (const fps of [30, 60, 144]) {
      let height = 0;
      for (let i = 0; i < fps; i++) height = approach(height, 2, 1 / fps);
      expect(height).toBeCloseTo(2 * (1 - Math.exp(-10)), 8);
      expect(approach(height, 0, 0)).toBe(height);
      expect(approach(height, 0, 1 / fps)).toBeGreaterThanOrEqual(0);
      expect(approach(height, 2, -1)).toBe(height);
    }
  });
});

it('wraps ghost yaw on the short arc and drives the same gait distance at every movement speed', async () => {
  const { approachAngle, locomotionDelta } = await import('./visual.js');
  const yaw = approachAngle(Math.PI - 0.01, -Math.PI + 0.01, 1 / 60);
  expect(yaw).toBeGreaterThan(Math.PI - 0.01);
  expect(yaw).toBeLessThan(Math.PI + 0.01);
  expect(locomotionDelta(3, 1.5, false)).toBeCloseTo(0.8);
  expect(locomotionDelta(3, 1.5, true)).toBeCloseTo(0.48);
  expect(locomotionDelta(0, 1.5, true)).toBe(0);
  expect(locomotionDelta(-1, 1.5, false)).toBe(0);
});
