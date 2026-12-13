import type { GameModeDefinition, ModeMissionState } from './story.js';
import type {
  CharacterAction,
  CharacterError,
  CharacterProfile,
  CharacterRuntime,
} from './characters.js';
import type { CaptureAction, CaptureSnapshot, CaptureTuning } from './capture.js';
import type { GhostDefinition } from './ghosts.js';

export const missionTypes = [
  'collection',
  'capture',
  'research',
  'exploration',
  'transport',
  'stabilization',
  'support',
  'story',
] as const;
export type MissionType = (typeof missionTypes)[number];
export type MissionPhase =
  | 'Created'
  | 'Preparing'
  | 'Loading'
  | 'Exploring'
  | 'Extraction'
  | 'Completed'
  | 'Failed'
  | 'Settlement';
export type MissionOutcome = 'Success' | 'Withdrawn' | 'Lost' | 'Abandoned' | 'SystemAbort';
export type MissionPlayerStatus =
  'Active' | 'Downed' | 'Lost' | 'Abandoned' | 'Extracted' | 'LeftBehind';
export type ObjectiveMetric =
  | 'artifactValue'
  | 'spirits'
  | 'research'
  | 'secret'
  | 'transport'
  | 'stabilization'
  | 'support'
  | 'story';
export interface MissionObjective {
  readonly id: string;
  readonly label: { readonly vi: string; readonly en: string };
  readonly metric: ObjectiveMetric;
  readonly target: number;
  readonly required: boolean;
  readonly hidden: boolean;
  readonly withinSeconds: number | null;
  readonly participants: number;
}
export interface MissionDefinition {
  readonly id: string;
  readonly type: MissionType;
  readonly name: { readonly vi: string; readonly en: string };
  readonly training: boolean;
  readonly objectives: readonly MissionObjective[];
}
export interface MissionNode {
  readonly id: string;
  readonly name: { readonly vi: string; readonly en: string };
  readonly links: readonly string[];
  readonly task: 'research' | 'secret' | 'stabilization' | 'support' | 'story' | null;
  readonly hazard: boolean;
}
export interface MissionRules {
  readonly deadlineSeconds: number;
  readonly travelSeconds: number;
  readonly taskSeconds: number;
  readonly depositSeconds: number;
  readonly launchHoldSeconds: number;
  readonly countdownSeconds: number;
  readonly disconnectGraceSeconds: number;
  readonly bleedoutSeconds: number;
  readonly reviveSeconds: number;
  readonly hazardSeconds: number;
  readonly contractBonus: number;
  readonly optionalBonus: number;
  readonly maxOptionalBonuses: number;
  readonly captureCredits: number;
  readonly captureResearch: number;
  readonly discoveryResearch: number;
  readonly failureResearchCap: number;
  readonly returnBonus: number;
  readonly difficulty: Readonly<Record<'guided' | 'standard' | 'unstable', number>>;
}
export interface MissionCatalog {
  readonly version: string;
  readonly rules: MissionRules;
  readonly missions: readonly MissionDefinition[];
  readonly nodes: readonly MissionNode[];
  readonly extractionNode: string;
  readonly ghostNode: string;
  readonly artifacts: readonly {
    readonly id: string;
    readonly nodeId: string;
    readonly value: number;
    readonly special: boolean;
  }[];
}
export interface MissionDependencies {
  readonly gameMode?: GameModeDefinition;
  readonly definitionId?: string;
  readonly ghost: GhostDefinition;
  readonly capture: CaptureTuning;
}
export interface MissionActor {
  character?: CharacterRuntime;
  id: string;
  nodeId: string;
  status: MissionPlayerStatus;
  connected: boolean;
  disconnectedAt: number | null;
  loaded: boolean;
  ready: boolean;
  tokens: number;
  downedAt: number | null;
  exposure: number;
  battery: number;
}
export interface MissionCargo {
  readonly id: string;
  readonly kind: 'artifact' | 'spirit';
  readonly value: number;
  readonly special: boolean;
  readonly speciesId: string | null;
  nodeId: string;
  custody: 'world' | 'carried' | 'escrow' | 'extracted' | 'lost';
  owner: string | null;
  deliveredAt: number | null;
  contributors: string[];
  partnerId?: string | null;
  carryOffered?: boolean;
}
export interface ObjectiveProgress extends MissionObjective {
  readonly current: number;
  readonly state: 'Pending' | 'Satisfied' | 'Committed' | 'Impossible';
}
export interface MissionManifest {
  readonly gameMode?: ModeMissionState;
  readonly missionId: string;
  readonly definitionId: string;
  readonly contentVersion: string;
  readonly outcome: MissionOutcome;
  readonly reason: 'launch' | 'deadline' | 'wipe' | 'disconnect' | 'abort' | 'anomaly';
  readonly at: number;
  readonly training: boolean;
  readonly difficulty: number;
  readonly rules: MissionRules;
  readonly cargo: readonly MissionCargo[];
  readonly objectives: readonly ObjectiveProgress[];
  readonly players: readonly {
    readonly id: string;
    readonly status: MissionPlayerStatus;
    readonly discoveries: readonly string[];
  }[];
  readonly returned: number;
}
export interface MissionReward {
  readonly missionId: string;
  readonly playerId: string;
  readonly credits: number;
  readonly research: number;
  readonly breakdown: {
    readonly artifacts: number;
    readonly spirits: number;
    readonly objectives: number;
    readonly members: number;
    readonly multiplier: number;
  };
}
export interface MissionSnapshot {
  readonly gameMode?: ModeMissionState;
  readonly characters?: Readonly<Record<string, CharacterProfile>>;
  readonly id: string;
  readonly phase: MissionPhase;
  readonly definition: MissionDefinition;
  readonly difficulty: 'guided' | 'standard' | 'unstable';
  readonly time: number;
  readonly revision: number;
  readonly actors: readonly MissionActor[];
  readonly cargo: readonly MissionCargo[];
  readonly objectives: readonly ObjectiveProgress[];
  readonly channels: readonly {
    readonly actorId: string;
    readonly type: string;
    readonly elapsed: number;
    readonly duration: number;
  }[];
  readonly launch: {
    readonly operator: string;
    readonly elapsed: number;
    readonly duration: number;
  } | null;
  readonly manifest: MissionManifest | null;
  readonly rewards: readonly MissionReward[];
  readonly capture: CaptureSnapshot;
}
export type MissionAction =
  | { readonly type: 'character'; readonly action: CharacterAction }
  | { readonly type: 'ability' }
  | { readonly type: 'prepare' | 'ready' | 'deploy' | 'loaded' | 'cancel' | 'settle' | 'leave' }
  | {
      readonly type: 'configure';
      readonly definitionId: string;
      readonly difficulty: 'guided' | 'standard' | 'unstable';
    }
  | { readonly type: 'move'; readonly nodeId: string }
  | {
      readonly type: 'pickup' | 'deposit' | 'withdraw' | 'drop' | 'carryOffer' | 'carryJoin';
      readonly itemId: string;
    }
  | { readonly type: 'task' }
  | { readonly type: 'revive'; readonly targetId: string }
  | { readonly type: 'launch'; readonly confirmedRevision: number | null }
  | { readonly type: 'capture'; readonly attempt: number; readonly action: CaptureAction };
export interface MissionCommand {
  readonly missionId: string;
  readonly sequence: number;
  readonly expectedRevision: number;
  readonly action: MissionAction;
}
export type MissionError =
  | CharacterError
  | 'settlement'
  | 'invalid'
  | 'stale'
  | 'phase'
  | 'actor'
  | 'position'
  | 'custody'
  | 'busy'
  | 'confirmation'
  | 'notReady';
export interface MissionReceipt {
  readonly sequence: number;
  readonly ok: boolean;
  readonly error: MissionError | null;
  readonly revision: number;
}
