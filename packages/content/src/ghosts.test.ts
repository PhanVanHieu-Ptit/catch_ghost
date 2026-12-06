import { expect, it } from 'vitest';
import { ghostCatalog, loadGhostCatalog } from './ghosts.js';
it('loads six immutable bilingual species with distinct evidence and capture profiles', () => {
  expect(ghostCatalog.ghosts).toHaveLength(6);
  expect(Object.isFrozen(ghostCatalog.ghosts[0])).toBe(true);
  expect(new Set(ghostCatalog.ghosts.map((g) => g.ability)).size).toBe(6);
  for (const g of ghostCatalog.ghosts)
    for (const key of [g.name, g.description, g.cue]) {
      expect(ghostCatalog.strings.vi[key]).toBeTruthy();
      expect(ghostCatalog.strings.en[key]).toBeTruthy();
    }
});
it('rejects impossible capture thresholds, duplicate IDs, missing translations and invalid scheduling', () => {
  expect(() =>
    loadGhostCatalog({ ...ghostCatalog, ghosts: [...ghostCatalog.ghosts, ghostCatalog.ghosts[0]] }),
  ).toThrow();
  expect(() =>
    loadGhostCatalog({ ...ghostCatalog, tuning: { ...ghostCatalog.tuning, capturableAt: 20 } }),
  ).toThrow();
  expect(() =>
    loadGhostCatalog({ ...ghostCatalog, tuning: { ...ghostCatalog.tuning, nearInterval: 10 } }),
  ).toThrow();
  expect(() =>
    loadGhostCatalog({ ...ghostCatalog, strings: { ...ghostCatalog.strings, vi: {} } }),
  ).toThrow();
});
