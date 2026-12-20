import { describe, expect, it } from 'vitest';
import { liteConfig, liteConfigSchema } from './lite.js';
describe('Lite content contracts', () => {
  it('supplies compatible defaults for lite-1 configs and rejects invalid runtime/fixture tuning', () => {
    const legacy = { ...liteConfig };
    Reflect.deleteProperty(legacy, 'runtime');
    Reflect.deleteProperty(legacy, 'world');
    expect(liteConfigSchema.parse(legacy)).toEqual(liteConfig);
    expect(
      liteConfigSchema.safeParse({ ...liteConfig, runtime: { hudHz: 0, maxCatchupSteps: 5 } })
        .success,
    ).toBe(false);
    expect(
      liteConfigSchema.safeParse({ ...liteConfig, world: { ...liteConfig.world, doorLift: -1 } })
        .success,
    ).toBe(false);
  });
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
