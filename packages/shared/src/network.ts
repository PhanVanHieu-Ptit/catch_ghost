import type { Vector3 } from './index.js';
import type { AnomalySnapshot, AnomalyEvent } from './anomaly.js';
import type { GhostState, GhostEffect, GhostEvent } from './ghosts.js';
import type { CooperativeTuning } from './cooperation.js';
import type { MatchState } from './multiplayer.js';

export interface MovementInput {
  readonly sequence: number;
  readonly moveX: number;
  readonly moveZ: number;
  readonly yaw: number;
  readonly pitch: number;
  readonly sprint: boolean;
  readonly crouch: boolean;
}
export interface NetworkPose {
  readonly position: Vector3;
  readonly yaw: number;
  readonly pitch: number;
}
export interface ReplicatedPlayer extends NetworkPose {
  readonly id: string;
  readonly nodeId: string;
  readonly epoch: number;
  readonly acknowledgedInput: number;
  readonly input: MovementInput | null;
  readonly animation:
    'Idle' | 'Walking' | 'Running' | 'Crouching' | 'Carrying' | 'Capturing' | 'Incapacitated';
  readonly connected: boolean;
}
export interface ReplicatedDoor {
  readonly id: string;
  readonly nodeId: string;
  readonly open: boolean;
  readonly version: number;
  readonly position: Vector3;
}
export interface ReplicatedArtifact {
  readonly id: string;
  readonly position: Vector3;
  readonly owner: string | null;
  readonly custody: string;
  readonly version: number;
}
export interface ReplicatedGhost extends NetworkPose {
  readonly id: string;
  readonly state: GhostState;
  readonly coherence: number;
}
export interface NetworkWorld {
  readonly tick: number;
  readonly time: number;
  readonly players: Readonly<Record<string, ReplicatedPlayer>>;
  readonly artifacts: Readonly<Record<string, ReplicatedArtifact>>;
  readonly doors: Readonly<Record<string, ReplicatedDoor>>;
  readonly ghosts: Readonly<Record<string, ReplicatedGhost>>;
  readonly inventories: Readonly<
    Record<
      string,
      {
        readonly equipment: readonly string[];
        readonly cargo: readonly string[];
        readonly battery: number;
        readonly tokens: number;
      }
    >
  >;
  readonly anomaly: AnomalySnapshot;
  readonly effects: readonly AnomalyEvent[];
  readonly ghostEffects: readonly GhostEffect[];
  readonly ghostEvents: readonly GhostEvent[];
}
export interface NetworkSettings {
  readonly cooperation?: CooperativeTuning;
  readonly fixedStepHz: number;
  readonly snapshotHz: number;
  readonly inputHz: number;
  readonly interpolationMs: number;
  readonly keyframeSeconds: number;
  readonly interestRadius: number;
  readonly maxPendingInputs: number;
  readonly inputTimeoutMs: number;
  readonly maxInputAgeMs: number;
  readonly movementSpeed: number;
  readonly sprintMultiplier: number;
  readonly crouchMultiplier: number;
}
export interface InputBatch {
  readonly roomId: string;
  readonly epoch: number;
  readonly serverTick: number;
  readonly inputs: readonly MovementInput[];
}
export interface DoorCommand {
  readonly roomId: string;
  readonly sequence: number;
  readonly doorId: string;
  readonly expectedVersion: number;
  readonly open: boolean;
}
export interface StatePatch {
  readonly path: readonly string[];
  readonly value?: unknown;
  readonly remove?: true;
}
export interface RoomDelta {
  readonly roomId: string;
  readonly sequence: number;
  readonly base: number;
  readonly patches: readonly StatePatch[];
}
export interface RoomKeyframe {
  readonly sequence: number;
  readonly state: MatchState;
}
