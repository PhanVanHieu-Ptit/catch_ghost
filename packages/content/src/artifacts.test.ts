import { describe, it, expect } from 'vitest';
import { artifactRarities, artifactBehaviorTypes } from '@da-hanh/shared';
import { artifactCatalog, loadArtifactCatalog } from './artifacts.js';
const copy = () => JSON.parse(JSON.stringify(artifactCatalog)) as typeof artifactCatalog;
describe('artifact catalog validation', () => {
  it('ships 30 bilingual artifacts, five per rarity, with all living behaviors', () => {
    expect(artifactCatalog.artifacts).toHaveLength(30);
    for (const rarity of artifactRarities)
      expect(artifactCatalog.artifacts.filter((a) => a.rarity === rarity)).toHaveLength(5);
    expect(
      new Set(artifactCatalog.artifacts.flatMap((a) => a.behaviors.map((b) => b.type))),
    ).toEqual(new Set(artifactBehaviorTypes));
    expect(Object.isFrozen(artifactCatalog.artifacts[0]!.behaviors)).toBe(true);
  });
  it.each([
    (c: ReturnType<typeof copy>) => ({ ...c, artifacts: [c.artifacts[0]!, c.artifacts[0]!] }),
    (c: ReturnType<typeof copy>) => ({ ...c, strings: { ...c.strings, en: {} } }),
    (c: ReturnType<typeof copy>) => ({ ...c, artifacts: [{ ...c.artifacts[0]!, weight: -1 }] }),
    (c: ReturnType<typeof copy>) => ({
      ...c,
      artifacts: [
        { ...c.artifacts[0]!, spawnRules: { ...c.artifacts[0]!.spawnRules, minAnomaly: 200 } },
      ],
    }),
    (c: ReturnType<typeof copy>) => ({
      ...c,
      artifacts: [
        { ...c.artifacts[0]!, behaviors: [{ ...c.artifacts[0]!.behaviors[0]!, duration: 999 }] },
      ],
    }),
    (c: ReturnType<typeof copy>) => ({
      ...c,
      artifacts: [
        {
          ...c.artifacts[0]!,
          behaviors: [
            {
              type: 'teleport',
              interval: [1, 2],
              chance: 1,
              duration: 1,
              whileCarried: true,
              radius: 2,
              attempts: 1,
            },
          ],
        },
      ],
    }),
    (c: ReturnType<typeof copy>) => ({
      ...c,
      artifacts: [
        {
          ...c.artifacts[0]!,
          interactionRules: { ...c.artifacts[0]!.interactionRules, carriers: 2 },
        },
      ],
    }),
    (c: ReturnType<typeof copy>) => ({ ...c, tuning: { ...c.tuning, valueFloor: NaN } }),
  ])('blocks invalid catalog before starting a session', (mutate) => {
    expect(() => loadArtifactCatalog(mutate(copy()))).toThrow();
  });
});
