import { describe, expect, it } from 'vitest';
import { characterCatalog, characterCatalogSchema } from './characters.js';
const draft = () => JSON.parse(JSON.stringify(characterCatalog)) as typeof characterCatalog;
describe('character content preflight', () => {
  it('loads four baseline roles with complete translations and fixed curves', () => {
    expect(characterCatalog.roles).toHaveLength(4);
    expect(characterCatalog.roles.every((r) => r.unlock.level === 1)).toBe(true);
    expect(characterCatalogSchema.safeParse(characterCatalog).success).toBe(true);
  });
  it.each([
    (c: ReturnType<typeof draft>) => {
      (c.levelXp as number[])[1] = 0;
    },
    (c: ReturnType<typeof draft>) => {
      Object.assign(c.roles[0]!.active, { power: 0.5 });
    },
    (c: ReturnType<typeof draft>) => {
      Object.assign(c.roles[0]!.skills[0]!, { requires: c.roles[0]!.skills[2]!.id });
    },
    (c: ReturnType<typeof draft>) => {
      Object.assign(c.roles[1]!.skills[0]!.unlock, { level: 100 });
    },
    (c: ReturnType<typeof draft>) => {
      Object.assign(c.roles[1]!, { equipment: ['missing'] });
    },
    (c: ReturnType<typeof draft>) => {
      delete (c.strings.en as Record<string, string>)[c.roles[2]!.name];
    },
    (c: ReturnType<typeof draft>) => {
      Object.assign(c.roles[3]!.skills[0]!, { costs: [] });
    },
    (c: ReturnType<typeof draft>) => {
      Object.assign(c.roles[0]!.unlock, { level: 2 });
    },
  ])(
    'rejects invalid curve, power, references, cycles, translations and unreachable locks',
    (mutate) => {
      const c = draft();
      mutate(c);
      expect(characterCatalogSchema.safeParse(c).success).toBe(false);
    },
  );
});
