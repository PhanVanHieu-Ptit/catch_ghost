import type { ArtifactRarity } from './artifacts.js';
import type { GhostAbility, GhostDefinition } from './ghosts.js';

export const captureChallenges = [
  'frequency',
  'waveform',
  'symbols',
  'rhythm',
  'cooperative',
] as const;
export type CaptureChallenge = (typeof captureChallenges)[number];
export type CaptureStage =
  'detect' | 'scan' | 'identify' | 'stabilize' | 'tune' | 'challenge' | 'seal' | 'ended';
export type CaptureFailure =
  'cancelled' | 'timeout' | 'mistakes' | 'disconnected' | 'conditions' | 'custody';
export interface CaptureReward {
  readonly id: string;
  readonly research: number;
  readonly credits: number;
  /** A seal is cargo, never a durable account award. Extraction settlement owns payment. */
  readonly status: 'pending-extraction';
}
export interface CaptureResult {
  readonly sessionId: string;
  readonly attempt: number;
  readonly outcome: 'captured' | CaptureFailure;
  readonly at: number;
  readonly sealedId: string | null;
  readonly reward: CaptureReward | null;
}
export interface CaptureRules {
  readonly version: string;
  readonly scanSeconds: number;
  readonly stabilizeSeconds: number;
  readonly lockSeconds: number;
  readonly graceSeconds: number;
  readonly decayPerSecond: number;
  readonly timeoutSeconds: number;
  readonly retrySeconds: number;
  readonly tolerance: number;
  readonly maxMistakes: number;
  readonly symbolCount: number;
  readonly rhythmBeats: number;
  readonly beatSeconds: number;
  readonly beatWindow: number;
  readonly helperBonus: number;
  readonly helperCap: number;
  readonly difficulty: number;
}
export interface CaptureTuning {
  readonly version: string;
  readonly base: Omit<CaptureRules, 'version' | 'difficulty'>;
  readonly species: Readonly<Record<GhostAbility, number>>;
  readonly rarity: Readonly<Record<ArtifactRarity, number>>;
  readonly equipment: Readonly<Record<'baseline' | 'calibrated', number>>;
  readonly spiritState: Readonly<Record<'restless' | 'weakened', number>>;
  readonly anomalyWeight: number;
  readonly partyWeight: number;
  readonly maxDifficulty: number;
  readonly rewards: { readonly credits: number; readonly research: number };
}
/** All values originate from the authority's world/equipment, never input messages. */
export interface CaptureEnvironment {
  readonly anomaly: number;
  readonly rarity: ArtifactRarity;
  readonly equipment: 'baseline' | 'calibrated';
  readonly spiritState: 'restless' | 'weakened';
}
export interface CaptureActorFacts {
  readonly connected: boolean;
  readonly active: boolean;
  readonly freeHands: boolean;
  readonly battery: number;
  readonly inRange: boolean;
  readonly lineOfSight: boolean;
}
export interface CaptureWorld {
  supportBonus?(): number;
  facts(actorId: string): CaptureActorFacts | null;
  environment(): CaptureEnvironment;
  reserve(ghostId: string, actorId: string): boolean;
  release(ghostId: string, actorId: string): void;
  /** Must atomically validate reserved capsule + ghost custody before committing. */
  seal(ghostId: string, actorId: string, sealedId: string): boolean;
  drain(actorId: string, seconds: number): void;
}
export type CaptureAction =
  | {
      readonly type:
        'detect' | 'scan' | 'stabilize' | 'start' | 'beat' | 'ready' | 'seal' | 'cancel' | 'retry';
    }
  | { readonly type: 'identify'; readonly speciesId: string }
  | { readonly type: 'adjust'; readonly frequency: number; readonly phase: number }
  | { readonly type: 'symbol'; readonly symbol: number };
export interface CaptureCommand {
  readonly sessionId: string;
  readonly attempt: number;
  readonly sequence: number;
  readonly action: CaptureAction;
}
export interface CaptureProgress {
  readonly stage: CaptureStage;
  readonly challenge: CaptureChallenge | null;
  readonly scan: number;
  readonly stability: number;
  readonly lock: number;
  readonly coherence: number;
  readonly symbolIndex: number;
  readonly beats: number;
  readonly mistakes: number;
}
export interface CaptureSnapshot {
  readonly sessionId: string;
  readonly attempt: number;
  readonly time: number;
  readonly deadline: number | null;
  readonly retryAt: number;
  readonly primary: string | null;
  readonly progress: CaptureProgress;
  readonly rules: CaptureRules;
  readonly environment: CaptureEnvironment;
  readonly evidence: GhostDefinition['evidence'];
  readonly identifiedAs: string | null;
  readonly target: {
    readonly frequency: number;
    readonly phase: number;
    readonly symbols: readonly number[];
  } | null;
  readonly nextBeatAt: number | null;
  readonly assistedRhythm: boolean;
  readonly actors: readonly {
    readonly id: string;
    readonly frequency: number;
    readonly phase: number;
    readonly ready: boolean;
    readonly valid: boolean;
  }[];
  readonly result: CaptureResult | null;
  readonly feedback:
    | 'ready'
    | 'accepted'
    | 'incorrect'
    | 'blocked'
    | 'locked'
    | 'beat'
    | 'retry'
    | CaptureFailure
    | 'captured';
  readonly revision: number;
}
