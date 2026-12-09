import { expect, it } from 'vitest';
import { missionCatalog, missionCatalogSchema } from './missions.js';
import { missionTypes } from '@da-hanh/shared';
it('provides all eight requested templates, training and solo-viable required objectives', () => {
  expect(new Set(missionCatalog.missions.map((m) => m.type))).toEqual(new Set(missionTypes));
  expect(missionCatalog.missions.some((m) => m.training)).toBe(true);
  expect(
    missionCatalog.missions.every((m) =>
      m.objectives.filter((o) => o.required).every((o) => o.participants === 1 && !o.hidden),
    ),
  ).toBe(true);
});
it('rejects unsolvable quotas, invalid graphs, duplicate IDs and required multiplayer barriers', () => {
  const mutate = (change: (c: ReturnType<typeof missionCatalogSchema.parse>) => void) => {
    const c = missionCatalogSchema.parse(missionCatalog);
    change(c);
    expect(missionCatalogSchema.safeParse(c).success).toBe(false);
  };
  mutate((c) => {
    c.missions[0]!.objectives[0]!.target = 100000;
  });
  mutate((c) => {
    c.nodes[0]!.links = ['missing'];
  });
  mutate((c) => {
    c.artifacts[1]!.id = c.artifacts[0]!.id;
  });
  mutate((c) => {
    c.missions[0]!.objectives[0]!.participants = 2;
  });
  mutate((c) => {
    c.rules.difficulty.standard = 2 as 1;
  });
});
