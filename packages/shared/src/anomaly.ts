export const anomalyEventTypes = [
  'powerOutage',
  'doorClose',
  'corridorShift',
  'deviceNoise',
  'falseLight',
  'artifactAwaken',
  'ghostBehavior',
  'secretOpen',
] as const;
export type AnomalyEventType = (typeof anomalyEventTypes)[number];
export const anomalySources = [
  'artifactCollected',
  'ghostAwakened',
  'environment',
  'ghostCaptured',
  'anchorActivated',
] as const;
export type AnomalySource = (typeof anomalySources)[number];
export type AnomalyDifficulty = 'guided' | 'standard' | 'unstable';
export interface AnomalyEventDefinition {
  type: AnomalyEventType;
  minValue: number;
  minProgress: number;
  weight: number;
  cost: number;
  cooldown: number;
  telegraph: number;
  duration: number;
}
export interface AnomalyTuning {
  version: string;
  initial: number;
  thresholds: readonly [25, 50, 75, 100];
  explorationPerSecond: number;
  sourceDeltas: Record<AnomalySource, number>;
  sourceCooldown: number;
  effects: { outageLight: number; awakenedLoad: number; ghostHearing: number };
  director: {
    interval: number;
    globalCooldown: number;
    budget: number;
    refillPerSecond: number;
    maxConcurrent: number;
    partyPressure: number;
    progressPressure: number;
  };
  difficulty: Record<AnomalyDifficulty, { gain: number; pressure: number }>;
  events: readonly AnomalyEventDefinition[];
}
/** Facts owned by the authoritative session, never accepted as client claims. */
export interface AnomalyContext {
  difficulty: AnomalyDifficulty;
  players: number;
  progress: number;
}
export interface AnomalyEvent {
  id: string;
  type: AnomalyEventType;
  target: string;
  phase: 'telegraph' | 'active' | 'restoring';
  startsAt: number;
  endsAt: number;
}
export interface AnomalySnapshot {
  seed: string;
  configVersion: string;
  time: number;
  value: number;
  band: 0 | 1 | 2 | 3 | 4;
  ended: boolean;
  reason: AnomalySource | 'exploration' | null;
  trend: -1 | 0 | 1;
  budget: number;
  randomState: number;
  sequence: number;
  events: readonly AnomalyEvent[];
  history: readonly {
    id: string;
    type: AnomalyEventType;
    at: number;
    result: 'scheduled' | 'applied' | 'cancelled' | 'finished';
  }[];
}
/** Geometry adapters must recheck occupancy, cargo clearance and mandatory reachability atomically. */
export interface AnomalyWorld {
  targets(type: AnomalyEventType): readonly string[];
  safe(type: AnomalyEventType, target: string): boolean;
  apply(event: Readonly<AnomalyEvent>): boolean;
  /** False defers restoration and retains the concurrency slot until geometry is safe. */
  release(event: Readonly<AnomalyEvent>): boolean;
  endCycle(): void;
}
export interface AnomalySite {
  rooms: readonly {
    id: string;
    x: number;
    y: number;
    mandatory: boolean;
    secret: boolean;
    anchor: boolean;
  }[];
  links: readonly {
    id: string;
    from: string;
    to: string;
    kind: 'path' | 'door' | 'corridor' | 'secret';
    alternative: string | null;
  }[];
  extraction: string;
  artifacts: readonly { id: string; room: string; weight: number }[];
  ghosts: readonly { id: string; room: string }[];
}
