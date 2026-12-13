/** Expansion content rules consume authority-owned facts, never client-submitted flags. */
export interface ContentPredicate {
  readonly fact: string;
  readonly op: 'eq' | 'gte' | 'lte';
  readonly value: number;
}
export const contentEffectKinds = [
  'echo',
  'decoy',
  'dim',
  'reveal',
  'waypoint',
  'cargo-drag',
  'cargo-mass',
  'interference',
  'pressure',
  'stabilize',
  'mark',
  'suppress',
] as const;
export interface ContentEffect {
  readonly kind: (typeof contentEffectKinds)[number];
  readonly target: 'self' | 'actor' | 'room' | 'cargo';
  readonly amount: number;
  readonly seconds: number;
}
export interface ContentRule {
  readonly id: string;
  readonly when: readonly ContentPredicate[];
  readonly effects: readonly ContentEffect[];
  readonly cooldownSeconds: number;
  readonly warningSeconds: number;
  readonly maxActivations: number;
}
export interface ContentFactDefinition {
  readonly id: string;
  readonly min: number;
  readonly max: number;
  readonly source: 'world' | 'equipment' | 'notebook';
  readonly description: string;
}

export type ContentTier = 'guided' | 'standard' | 'unstable';
export interface ContentLootEntry {
  readonly artifactId: string;
  readonly weight: number;
  readonly minTier: ContentTier;
  readonly maxPerRun: number;
}
export interface ContentExtractionOption {
  readonly id: string;
  readonly when: readonly ContentPredicate[];
  readonly fallback: boolean;
}
