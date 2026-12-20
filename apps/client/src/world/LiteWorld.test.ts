import { describe, it, expect } from 'vitest';
import { liteConfig } from '@da-hanh/content';
import { createLiteFixtures, createLiteLayout } from '@da-hanh/game-core';

describe('Lite world fixtures', () => {
  it('preserves seeded loot and authored switch/door transforms without sharing mutable runs', () => {
    const layout = createLiteLayout(liteConfig, 'fixture-13');
    const before = structuredClone(layout);
    const fixtures = createLiteFixtures(liteConfig, layout);
    expect(layout).toEqual(before);
    expect(fixtures.switches[0]).toMatchObject({
      position: [-6.3, 0.95, 0.25],
      size: [0.28, 0.4, 0.24],
    });
    expect(fixtures.loot[0]!.position).toEqual([-3, 0.55, 3]);
    expect(fixtures.geometry.find((entity) => entity.id === 'door.west')!.kind).toBe('door');
    const moved = {
      ...liteConfig,
      world: { ...liteConfig.world, switchOffset: [1, 2, 3] as const },
    };
    expect(createLiteFixtures(moved, layout).switches[0]!.position).toEqual([-4, 3.5, 3]);
    expect(new Set(fixtures.entities.map((entity) => entity.id)).size).toBe(
      fixtures.entities.length,
    );
  });
});
