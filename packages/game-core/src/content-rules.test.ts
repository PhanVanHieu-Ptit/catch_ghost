import { describe, expect, it } from 'vitest';
import type { ContentRule, ContentFactDefinition } from '@da-hanh/shared';
import {
  ContentRuleRuntime,
  contentConditionsMet,
  rollContentLoot,
  selectContentExtraction,
} from './content-rules.js';
const facts: ContentFactDefinition[] = [
  { id: 'ready', min: 0, max: 1, source: 'world', description: 'Ready' },
];
const rule: ContentRule = {
  id: 'event',
  when: [{ fact: 'ready', op: 'eq', value: 1 }],
  effects: [{ kind: 'echo', target: 'room', amount: 1, seconds: 0.1 }],
  cooldownSeconds: 0.2,
  warningSeconds: 0.1,
  maxActivations: 2,
};
describe('content authority runtime', () => {
  it('warns before effects, rechecks conditions, consumes bounded opportunities and releases leases', () => {
    const runtime = new ContentRuleRuntime([rule], facts);
    expect(runtime.step(0.1, { ready: 1 })).toEqual([]);
    expect(runtime.warnings()).toEqual([{ ruleId: 'event', executeAt: 0.2 }]);
    expect(runtime.step(0.1, { ready: 0 })).toEqual([]);
    expect(runtime.warnings()).toEqual([]);
    runtime.step(0.1, { ready: 1 });
    expect(runtime.step(0.1, { ready: 1 })).toEqual([]);
    expect(runtime.step(0.1, { ready: 1 })).toHaveLength(1);
    expect(runtime.active()).toHaveLength(1);
    expect(runtime.step(0.1, { ready: 1 })).toEqual([]);
    expect(runtime.active()).toEqual([]);
    for (let n = 0; n < 10; n++) expect(runtime.step(0.1, { ready: 1 })).toEqual([]);
    expect(runtime.dispose()).toEqual([]);
    expect(() => runtime.step(0.1, { ready: 1 })).toThrow('Runtime was disposed');
  });
  it('validates a whole step before advancing time and never coerces missing/NaN facts', () => {
    const runtime = new ContentRuleRuntime([{ ...rule, warningSeconds: 0 }], facts);
    for (const input of [{ ready: NaN }, { ready: 2 }, { forged: 1 }])
      expect(() => runtime.step(0.1, input)).toThrow();
    for (const dt of [0, -1, 0.11, Infinity, NaN])
      expect(() => runtime.step(dt, { ready: 1 })).toThrow();
    expect(runtime.step(0.1, { ready: 1 })[0]?.startedAt).toBe(0.1);
    expect(contentConditionsMet(rule.when, {})).toBe(false);
    expect(contentConditionsMet(rule.when, { ready: NaN })).toBe(false);
  });
  it('owns rule copies and revokes pending warnings on disposal', () => {
    const mutable = structuredClone(rule);
    const runtime = new ContentRuleRuntime([mutable], facts);
    (mutable as { warningSeconds: number }).warningSeconds = 0;
    expect(runtime.step(0.1, { ready: 1 })).toEqual([]);
    runtime.dispose();
    expect(runtime.warnings()).toEqual([]);
  });
  it('selects weighted loot by tier and cap without mutating authoritative counts', () => {
    const entries = [
      { artifactId: 'common', weight: 3, minTier: 'guided', maxPerRun: 1 },
      { artifactId: 'rare', weight: 1, minTier: 'unstable', maxPerRun: 1 },
    ] as const;
    const counts = new Map<string, number>();
    expect(rollContentLoot(entries, 'guided', counts, 0.99)?.artifactId).toBe('common');
    expect(rollContentLoot(entries, 'unstable', counts, 0.74)?.artifactId).toBe('common');
    expect(rollContentLoot(entries, 'unstable', counts, 0.75)?.artifactId).toBe('rare');
    counts.set('common', 1);
    expect(rollContentLoot(entries, 'guided', counts, 0.5)).toBe(null);
    expect(counts.get('common')).toBe(1);
    for (const n of [-0.1, 1, NaN])
      expect(() => rollContentLoot(entries, 'guided', counts, n)).toThrow();
  });
  it('prefers unlocked extraction and always provides the unconditional fallback', () => {
    const options = [
      { id: 'fallback', when: [], fallback: true },
      { id: 'special', when: rule.when, fallback: false },
    ];
    expect(selectContentExtraction(options, {})?.id).toBe('fallback');
    expect(selectContentExtraction(options, { ready: 1 })?.id).toBe('special');
  });
});
