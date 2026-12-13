import { describe, expect, it } from 'vitest';
import {
  expansionPacks,
  expansionAssets,
  expansionRuntimeBindings,
  loadContentPacks,
  contentCounts,
  contentTargets,
} from '../../packages/content/src/packs/index.js';
import {
  ContentRuleRuntime,
  contentConditionsMet,
  generateMap,
  MapValidator,
} from '../../packages/game-core/src/index.js';
const copy = () => structuredClone(expansionPacks);
const load = (packs: unknown) =>
  loadContentPacks(packs as unknown[], expansionAssets, expansionRuntimeBindings);

describe('content pack release gates', () => {
  it('loads every cumulative pack boundary atomically and freezes returned content', () => {
    for (let n = 1; n <= expansionPacks.length; n++)
      expect(load(expansionPacks.slice(0, n))).toHaveLength(n);
    expect(Object.isFrozen(expansionPacks[0]!.ghosts[0]!.capture.when)).toBe(true);
    const counts = contentCounts(expansionPacks);
    expect(counts).toEqual(contentTargets);
    for (const key of Object.keys(contentTargets) as (keyof typeof contentTargets)[])
      expect(counts[key]).toBeLessThanOrEqual(contentTargets[key]);
  });
  it('rejects duplicate IDs across packs and categories', () => {
    const packs = copy();
    packs[0]!.equipment[0]!.id = packs[0]!.ghosts[0]!.id;
    expect(() => load(packs)).toThrow('Duplicate content ID');
  });
  it('rejects missing assets and stale runtime bindings', () => {
    const packs = copy();
    packs[0]!.ghosts[0]!.assetId = 'asset.missing';
    expect(() => load(packs)).toThrow('Missing asset');
    packs[0]!.ghosts[0]!.runtimeId = 'unknown-live-species';
    expect(() => load(packs)).toThrow('Unknown runtime binding');
  });
  it('rejects invalid refs, impossible quotas and absent solo fallback', () => {
    const packs = copy();
    packs[0]!.maps[0]!.ecology[0]!.ghostId = 'missing';
    expect(() => load(packs)).toThrow('Invalid ghosts reference');
    const impossible = copy();
    impossible[0]!.missions[0]!.objectives[0]!.count = 10;
    expect(() => load(impossible)).toThrow('Unreachable mission loot');
    const trapped = copy();
    trapped[0]!.maps[0]!.extractions[0]!.when = [{ fact: 'fact.nearby', op: 'eq', value: 0 }];
    expect(() => load(trapped)).toThrow('Unconditional solo extraction fallback');
  });
  it('rejects missing translations, contradictory capture and mechanical clones', () => {
    const packs = copy();
    delete packs[0]!.strings.en[packs[0]!.ghosts[0]!.counterplay];
    expect(() => load(packs)).toThrow('Missing en translation');
    const contradictory = copy();
    contradictory[0]!.ghosts[0]!.capture.when.push({ fact: 'fact.identified', op: 'eq', value: 0 });
    expect(() => load(contradictory)).toThrow('Contradictory conditions');
    const clone = copy();
    const [first, second] = clone[0]!.ghosts;
    second!.rules = structuredClone(first!.rules).map((r) => ({
      ...r,
      id: r.id + '-clone',
      cooldownSeconds: r.cooldownSeconds + 1,
    }));
    second!.capture.when = structuredClone(first!.capture.when);
    expect(() => load(clone)).toThrow('Mechanical ghost clone');
  });
  it('rejects cycles, unordered dependencies, bad resource bounds and configuration keys', () => {
    const packs = copy();
    const story = packs[0]!.missions.filter((m) => m.kind === 'story');
    story[0]!.prerequisites.push(story[1]!.id);
    expect(() => load(packs)).toThrow('Mission prerequisite cycle');
    expect(() => load([{ ...expansionPacks[0], requires: ['missing-pack'] }])).toThrow(
      'Missing or unordered',
    );
    const bad = copy();
    bad[0]!.facts[0]!.max = -1;
    expect(() => load(bad)).toThrow('Invalid fact bounds');
    expect(() => load([{ ...expansionPacks[0], surprise: true }])).toThrow();
  });
  it('requires declared dependency closures and rejects duplicate asset IDs', () => {
    const packs = copy();
    packs[1]!.requires = [];
    expect(() => load(packs)).toThrow('Fact requires undeclared pack');
    expect(() =>
      loadContentPacks(
        expansionPacks,
        [...expansionAssets, expansionAssets[0]],
        expansionRuntimeBindings,
      ),
    ).toThrow('Duplicate asset ID');
  });
  for (const pack of expansionPacks) {
    describe(pack.id, () => {
      const facts = expansionPacks
        .slice(0, expansionPacks.indexOf(pack) + 1)
        .flatMap((p) => p.facts);
      for (const ghost of pack.ghosts) {
        it(`${ghost.id}: unique capture gate requires identification and every species fact`, () => {
          const values = Object.fromEntries(ghost.capture.when.map((p) => [p.fact, p.value]));
          expect(contentConditionsMet(ghost.capture.when, values)).toBe(true);
          for (const p of ghost.capture.when) {
            const missing = { ...values };
            delete missing[p.fact];
            expect(contentConditionsMet(ghost.capture.when, missing)).toBe(false);
          }
          const runtime = new ContentRuleRuntime(ghost.rules, facts);
          expect(runtime.step(1 / 30, {})).toEqual([]);
          const trigger = Object.fromEntries(ghost.rules[0]!.when.map((p) => [p.fact, p.value]));
          expect(runtime.step(1 / 30, trigger).length).toBeGreaterThan(0);
          expect(runtime.step(1 / 30, trigger)).toEqual([]);
          expect(runtime.dispose().length).toBeGreaterThan(0);
          expect(runtime.active()).toEqual([]);
        });
      }
      it('generates deterministic accessible blockouts with real catalog references', () => {
        for (const map of pack.maps)
          for (let seed = 0; seed < 8; seed++) {
            const generated = generateMap(map.kit, `pack-test-${seed}`);
            expect(new MapValidator(map.kit).validate(generated).valid).toBe(true);
            expect(generateMap(map.kit, `pack-test-${seed}`).hash).toBe(generated.hash);
            expect(
              generated.loot.every((s) => map.loot.some((l) => l.artifactId === s.contentId)),
            ).toBe(true);
          }
      });
      it('runs every content rule without unknown facts and with bounded effects', () => {
        const rules = [
          ...pack.maps.flatMap((m) => m.mechanics.map((v) => v.rule)),
          ...pack.artifacts.flatMap((a) => a.rules),
          ...pack.equipment.flatMap((e) => e.rules),
          ...pack.events.map((e) => e.rule),
        ];
        for (const rule of rules) {
          const runtime = new ContentRuleRuntime([rule], facts);
          const matching = Object.fromEntries(rule.when.map((p) => [p.fact, p.value]));
          let emitted = runtime.step(1 / 30, matching);
          if (rule.warningSeconds > 0) {
            expect(emitted).toEqual([]);
            expect(runtime.warnings()).toHaveLength(1);
            for (let tick = 0; tick < Math.ceil(rule.warningSeconds * 30); tick++)
              emitted = runtime.step(1 / 30, matching);
          }
          expect(emitted.length).toBeGreaterThan(0);
          runtime.dispose();
        }
      });
    });
  }
});
