import {
  AppError,
  type ContentFactDefinition,
  type ContentPredicate,
  type ContentRule,
  type ContentEffect,
  type ContentTier,
  type ContentLootEntry,
  type ContentExtractionOption,
} from '@da-hanh/shared';

export function contentConditionsMet(
  conditions: readonly ContentPredicate[],
  facts: Readonly<Record<string, number>>,
): boolean {
  return conditions.every((p) => {
    const value = facts[p.fact];
    if (value === undefined || !Number.isFinite(value)) return false;
    return p.op === 'eq' ? value === p.value : p.op === 'gte' ? value >= p.value : value <= p.value;
  });
}
export interface ContentRuleLease {
  readonly id: string;
  readonly ruleId: string;
  readonly startedAt: number;
  readonly expiresAt: number;
  readonly effect: ContentEffect;
}
/** One instance per subject/session. Leases are declarative; adapters own reversible application.
 * No rewards, custody, position writes or wall clock are available to a content rule.
 */
export class ContentRuleRuntime {
  private time = 0;
  private serial = 0;
  private disposed = false;
  private readonly pending = new Map<string, { rule: ContentRule; executeAt: number }>();
  private readonly history = new Map<string, { count: number; nextAt: number }>();
  private readonly leases = new Map<string, ContentRuleLease>();
  private readonly rules: readonly ContentRule[];
  private readonly definitions: ReadonlyMap<string, ContentFactDefinition>;
  constructor(rules: readonly ContentRule[], facts: readonly ContentFactDefinition[]) {
    if (
      new Set(rules.map((r) => r.id)).size !== rules.length ||
      new Set(facts.map((f) => f.id)).size !== facts.length
    )
      throw new AppError('INVALID_CONTENT_RULE', 'Duplicate rule or fact');
    this.rules = rules.map((r) => ({
      ...r,
      when: r.when.map((p) => ({ ...p })),
      effects: r.effects.map((e) => ({ ...e })),
    }));
    this.definitions = new Map(facts.map((f) => [f.id, { ...f }]));
    for (const r of this.rules) {
      if (
        !Number.isFinite(r.cooldownSeconds) ||
        r.cooldownSeconds <= 0 ||
        !Number.isInteger(r.maxActivations) ||
        r.maxActivations < 1 ||
        !Number.isFinite(r.warningSeconds) ||
        r.warningSeconds < 0 ||
        !r.when.length ||
        !r.effects.length
      )
        throw new AppError('INVALID_CONTENT_RULE', r.id);
      for (const p of r.when) {
        const f = this.definitions.get(p.fact);
        if (!f || !Number.isFinite(p.value) || p.value < f.min || p.value > f.max)
          throw new AppError('INVALID_CONTENT_RULE', p.fact);
      }
      if (
        r.effects.some(
          (e) => !Number.isFinite(e.seconds) || e.seconds <= 0 || !Number.isFinite(e.amount),
        )
      )
        throw new AppError('INVALID_CONTENT_RULE', r.id);
    }
  }
  step(
    seconds: number,
    authorityFacts: Readonly<Record<string, number>>,
  ): readonly ContentRuleLease[] {
    if (this.disposed) throw new AppError('CONTENT_RULE_DISPOSED', 'Runtime was disposed');
    if (!Number.isFinite(seconds) || seconds <= 0 || seconds > 0.1)
      throw new AppError(
        'INVALID_CONTENT_STEP',
        'Content rules require a fixed step <= 0.1 seconds',
      );
    for (const [id, value] of Object.entries(authorityFacts)) {
      const f = this.definitions.get(id);
      if (!f || !Number.isFinite(value) || value < f.min || value > f.max)
        throw new AppError('INVALID_CONTENT_FACT', id);
    }
    this.time += seconds;
    for (const [id, lease] of this.leases)
      if (lease.expiresAt <= this.time + 1e-9) this.leases.delete(id);
    const emitted: ContentRuleLease[] = [];
    const emit = (r: ContentRule) => {
      for (const effect of r.effects) {
        const lease = Object.freeze({
          id: `${r.id}/${++this.serial}`,
          ruleId: r.id,
          startedAt: this.time,
          expiresAt: this.time + effect.seconds,
          effect: Object.freeze({ ...effect }),
        });
        emitted.push(lease);
        this.leases.set(lease.id, lease);
      }
    };
    for (const [id, pending] of this.pending) {
      if (pending.executeAt > this.time + 1e-9) continue;
      this.pending.delete(id);
      if (contentConditionsMet(pending.rule.when, authorityFacts)) emit(pending.rule);
    }
    for (const r of this.rules) {
      const history = this.history.get(r.id);
      if (
        (history && (history.count >= r.maxActivations || history.nextAt > this.time + 1e-9)) ||
        !contentConditionsMet(r.when, authorityFacts)
      )
        continue;
      this.history.set(r.id, {
        count: (history?.count ?? 0) + 1,
        nextAt: this.time + r.warningSeconds + r.cooldownSeconds,
      });
      if (r.warningSeconds > 0)
        this.pending.set(r.id, { rule: r, executeAt: this.time + r.warningSeconds });
      else emit(r);
    }
    return emitted;
  }
  warnings(): readonly { ruleId: string; executeAt: number }[] {
    return [...this.pending].map(([ruleId, p]) => ({ ruleId, executeAt: p.executeAt }));
  }
  active(): readonly ContentRuleLease[] {
    return [...this.leases.values()];
  }
  /** Return outstanding leases so the owner can revoke effects before releasing its world port. */
  dispose(): readonly ContentRuleLease[] {
    const outstanding = this.active();
    this.leases.clear();
    this.pending.clear();
    this.history.clear();
    this.disposed = true;
    return outstanding;
  }
}

/** Selection helpers operate on authority state and an injected [0,1) roll. */
export function selectContentExtraction<T extends ContentExtractionOption>(
  options: readonly T[],
  facts: Readonly<Record<string, number>>,
): T | null {
  return (
    options.find((e) => !e.fallback && contentConditionsMet(e.when, facts)) ??
    options.find((e) => e.fallback && contentConditionsMet(e.when, facts)) ??
    null
  );
}
export function rollContentLoot<T extends ContentLootEntry>(
  entries: readonly T[],
  tier: ContentTier,
  counts: ReadonlyMap<string, number>,
  roll: number,
): T | null {
  if (!Number.isFinite(roll) || roll < 0 || roll >= 1)
    throw new AppError('INVALID_CONTENT_ROLL', 'Roll must be in [0, 1)');
  const tiers = ['guided', 'standard', 'unstable'];
  const eligible = entries.filter(
    (e) =>
      tiers.indexOf(e.minTier) <= tiers.indexOf(tier) &&
      (counts.get(e.artifactId) ?? 0) < e.maxPerRun &&
      e.weight > 0,
  );
  let cursor = roll * eligible.reduce((sum, e) => sum + e.weight, 0);
  for (const entry of eligible) {
    cursor -= entry.weight;
    if (cursor < 0) return entry;
  }
  return eligible.at(-1) ?? null;
}
