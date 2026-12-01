import { describe, expect, it } from 'vitest';
import { EntityRegistry, FixedStepRunner, GameLoop } from './index.js';

const entity = {
  id: 'box',
  kind: 'solid',
  position: [0, 0, 0],
  size: [1, 1, 1],
  color: '#ffffff',
} as const;
describe('engine lifecycle and clock', () => {
  it('rejects duplicate IDs and counts only active instances', () => {
    expect(() => new EntityRegistry([entity, entity])).toThrow('Duplicate');
    const registry = new EntityRegistry([entity]);
    expect(registry.count).toBe(1);
    registry.require('box').active = false;
    expect(registry.count).toBe(0);
    expect(() => registry.require('missing')).toThrow();
    registry.dispose();
    registry.dispose();
    expect(registry.entities.size).toBe(0);
  });
  it('can reuse output storage in the frame loop', () => {
    const runner = new FixedStepRunner({ fixedStepHz: 30, maxCatchupSteps: 5 }, () => undefined);
    const output = { steps: 0, alpha: 0, droppedSeconds: 0 };
    expect(runner.advance(1 / 30, output)).toBe(output);
    expect(output.steps).toBe(1);
  });
  it('bounds catch-up, resets the pause remainder and rejects invalid deltas', () => {
    let ticks = 0;
    const loop = new GameLoop({ fixedStepHz: 30, maxCatchupSteps: 5 }, () => ticks++);
    loop.advance(60);
    expect(ticks).toBe(5);
    expect(loop.droppedSeconds).toBeCloseTo(60 - 5 / 30);
    loop.advance(1 / 60);
    loop.setPaused(true);
    expect(loop.advance(60)).toBe(1);
    loop.setPaused(false);
    loop.advance(1 / 60);
    expect(ticks).toBe(5);
    expect(() => loop.advance(NaN)).toThrow();
  });
});
