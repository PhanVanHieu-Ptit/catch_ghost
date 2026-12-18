import { describe, expect, it } from 'vitest';
import { liteConfig, liteConfigSchema } from './lite.js';
describe('Lite content contracts', () => {
  it('rejects unknown runtime IDs, duplicate sockets, unreachable bag quotas and inconsistent movement', () => {
    expect(liteConfigSchema.safeParse({ ...liteConfig, quota: 10000 }).success).toBe(false);
    expect(
      liteConfigSchema.safeParse({
        ...liteConfig,
        artifacts: [
          { ...liteConfig.artifacts[0], definitionId: 'unknown' },
          ...liteConfig.artifacts.slice(1),
        ],
      }).success,
    ).toBe(false);
    expect(
      liteConfigSchema.safeParse({
        ...liteConfig,
        map: {
          ...liteConfig.map,
          lootSockets: liteConfig.map.lootSockets.map(() => liteConfig.map.lootSockets[0]),
        },
      }).success,
    ).toBe(false);
    expect(
      liteConfigSchema.safeParse({
        ...liteConfig,
        movement: { ...liteConfig.movement, sprintSpeed: 1 },
      }).success,
    ).toBe(false);
  });
});
