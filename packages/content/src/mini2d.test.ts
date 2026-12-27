import { it, expect } from 'vitest';
import { mini2dConfig, mini2dConfigSchema } from './mini2d.js';
it('rejects invalid movement, duplicate world IDs, outside points and impossible bag targets', () => {
  expect(mini2dConfigSchema.safeParse({ ...mini2dConfig, sprintSpeed: 1 }).success).toBe(false);
  expect(
    mini2dConfigSchema.safeParse({
      ...mini2dConfig,
      map: { ...mini2dConfig.map, walls: [...mini2dConfig.map.walls, mini2dConfig.map.walls[0]] },
    }).success,
  ).toBe(false);
  expect(
    mini2dConfigSchema.safeParse({
      ...mini2dConfig,
      map: { ...mini2dConfig.map, spawn: { x: 99999, y: 1 } },
    }).success,
  ).toBe(false);
  expect(
    mini2dConfigSchema.safeParse({
      ...mini2dConfig,
      slots: 5,
      relics: mini2dConfig.relics.slice(0, 3),
    }).success,
  ).toBe(false);
});
