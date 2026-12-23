import { describe, expect, it } from 'vitest';
import { spiritSpriteFrame, spiritSpriteUv } from './spiritSprite.js';

describe('spirit sprite animation', () => {
  it('cycles idle and pursuit poses without leaving the intended atlas row', () => {
    expect(spiritSpriteFrame('Patrol', 0, false)).toBe(0);
    expect(spiritSpriteFrame('Patrol', 0.6, false)).toBe(1);
    expect(spiritSpriteFrame('Patrol', 1, false)).toBe(0);
    for (const state of ['Alert', 'Chase', 'Interact', 'Hunt', 'Attacking']) {
      expect(spiritSpriteFrame(state, 0, false)).toBe(2);
      expect(spiritSpriteFrame(state, 0.3, false)).toBe(3);
      expect(spiritSpriteFrame(state, 0.6, false)).toBe(2);
    }
    expect(spiritSpriteFrame('Weakened', 0, false)).toBe(0);
  });

  it('keeps the pose cue while disabling frame animation for reduced motion', () => {
    for (const time of [0, 0.3, 1, 35]) {
      expect(spiritSpriteFrame('Chase', time, true)).toBe(2);
      expect(spiritSpriteFrame('Patrol', time, true)).toBe(0);
    }
  });

  it('inverts the authored top-down rows and keeps samples inset within each cell', () => {
    for (let frame = 0; frame < 4; frame++) {
      const uv = spiritSpriteUv(frame);
      const cellX = (frame % 2) / 2,
        cellY = (1 - Math.floor(frame / 2)) / 2;
      expect(uv.x).toBeGreaterThan(cellX);
      expect(uv.y).toBeGreaterThan(cellY);
      expect(uv.x + uv.width).toBeLessThan(cellX + 0.5);
      expect(uv.y + uv.height).toBeLessThan(cellY + 0.5);
    }
    for (const frame of [-1, 0.5, 4, NaN]) expect(() => spiritSpriteUv(frame)).toThrow();
  });
});
