import type { MapPosition, NavigationGraph } from './map.js';

export const ghostStates = [
  'Dormant',
  'Idle',
  'Patrol',
  'Investigate',
  'Alert',
  'Chase',
  'Interact',
  'Retreat',
  'Weakened',
  'Capturable',
  'Captured',
] as const;
export type GhostState = (typeof ghostStates)[number];
export const ghostAbilities = [
  'bell',
  'reflection',
  'disguise',
  'lureLight',
  'darkness',
  'timeShift',
] as const;
export type GhostAbility = (typeof ghostAbilities)[number];
export type GhostSense = 'vision' | 'hearing' | 'distance' | 'light' | 'artifact' | 'anomaly';
export interface GhostDefinition {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly cue: string;
  readonly ability: GhostAbility;
  readonly color: string;
  readonly evidence: readonly {
    readonly type: 'shape' | 'cadence' | 'residue';
    readonly code: string;
  }[];
  readonly senses: {
    readonly visionRange: number;
    readonly fieldOfView: number;
    readonly hearingMultiplier: number;
    readonly distanceRange: number;
    readonly lightSensitivity: number;
    readonly artifactAttraction: number;
    readonly anomalySensitivity: number;
  };
  readonly movement: { readonly patrol: number; readonly chase: number };
  readonly abilityCooldown: number;
  readonly effectSeconds: number;
  readonly capture: {
    readonly recipe: 'rolling' | 'held' | 'alternating';
    readonly frequency: number;
    readonly condition:
      | 'quiet'
      | 'reflectionScanned'
      | 'disguiseRevealed'
      | 'lureExtinguished'
      | 'illuminated'
      | 'environmentStable';
    readonly threshold: number;
  };
}
export interface GhostTuning {
  readonly targetWeights: {
    readonly distance: number;
    readonly noise: number;
    readonly artifact: number;
    readonly resonance: number;
  };
  readonly utility: {
    readonly target: number;
    readonly stimulus: number;
    readonly ability: number;
    readonly patrol: number;
  };
  readonly darknessSpeedBoost: number;
  readonly maxStep: number;
  readonly activeLimit: number;
  readonly spawnDistance: number;
  readonly spawnWarning: number;
  readonly alertSeconds: number;
  readonly windupSeconds: number;
  readonly recoverSeconds: number;
  readonly idleSeconds: number;
  readonly memorySeconds: number;
  readonly hearingMemory: number;
  readonly noiseTransmission: number;
  readonly retargetMargin: number;
  readonly attackRange: number;
  readonly attackDamage: number;
  readonly navTimeout: number;
  readonly nearDistance: number;
  readonly farDistance: number;
  readonly activeInterval: number;
  readonly nearInterval: number;
  readonly farInterval: number;
  readonly dormantInterval: number;
  readonly captureRange: number;
  readonly frequencyTolerance: number;
  readonly captureGain: number;
  readonly captureDecay: number;
  readonly captureGrace: number;
  readonly weakenedAt: number;
  readonly capturableAt: number;
  readonly coherenceMax: number;
}
export interface GhostCatalog {
  readonly schemaVersion: 1;
  readonly contentVersion: string;
  readonly tuning: GhostTuning;
  readonly ghosts: readonly GhostDefinition[];
  readonly strings: {
    readonly vi: Readonly<Record<string, string>>;
    readonly en: Readonly<Record<string, string>>;
  };
}
export interface GhostActor {
  readonly id: string;
  readonly position: MapPosition;
  readonly roomId: string;
  readonly active: boolean;
  readonly protected: boolean;
  readonly light: number;
  readonly carryingArtifact: boolean;
  readonly resonance: boolean;
}
/** Leased simulation events, never microphone or hidden player tracking. */
export interface GhostStimulus {
  readonly id: string;
  readonly kind: 'noise' | 'light' | 'artifact' | 'anomaly';
  readonly position: MapPosition;
  readonly roomId: string;
  readonly at: number;
  readonly radius: number;
  readonly strength: number;
  readonly ownerId?: string;
}
export interface GhostObservation {
  readonly id: string;
  readonly position: MapPosition;
  readonly roomId: string;
  readonly at: number;
  readonly senses: readonly GhostSense[];
  readonly score: number;
  readonly visible: boolean;
}
export interface GhostPerception {
  readonly target: GhostObservation | null;
  readonly stimulus: {
    readonly id: string;
    readonly position: MapPosition;
    readonly roomId: string;
    readonly at: number;
    readonly score: number;
    readonly sense: GhostSense;
  } | null;
}
export interface GhostInstance {
  readonly id: string;
  readonly definitionId: string;
  readonly origin: MapPosition;
  position: MapPosition;
  roomId: string;
  heading: number;
  state: GhostState;
  stateSince: number;
  reason: string;
  perception: GhostPerception;
  coherence: number;
  nextThink: number;
  thinkCount: number;
  updateInterval: number;
  path: readonly MapPosition[];
}
export interface GhostEffect {
  readonly id: string;
  readonly ghostId: string;
  readonly ability: GhostAbility;
  readonly position: MapPosition;
  readonly expiresAt: number;
  /** Presentation leases cannot supply true evidence, cargo or collision topology. */
  readonly decoy: boolean;
}
export interface GhostEvent {
  readonly id: string;
  readonly ghostId: string;
  readonly at: number;
  readonly type: 'transition' | 'warning' | 'ability' | 'hit' | 'miss' | 'captured';
  readonly reason: string;
  readonly state: GhostState;
  readonly cue: string;
}
/** Facts queried from the authority's equipment/notebook/environment, never a client payload. */
export interface GhostCaptureContext {
  readonly actorId: string;
  readonly active: boolean;
  readonly freeHands: boolean;
  readonly battery: number;
  readonly position: MapPosition;
  readonly anchor: MapPosition | null;
  readonly identifiedAs: string | null;
  readonly evidence: readonly string[];
  readonly recipe: string;
  readonly frequency: number;
  readonly capsuleAvailable: boolean;
  readonly quietSeconds: number;
  readonly reflectionScanned: boolean;
  readonly disguiseRevealed: boolean;
  readonly lureExtinguished: boolean;
  readonly light: number;
  readonly stableSeconds: number;
}
export type GhostCaptureReason =
  | 'captured'
  | 'dormant'
  | 'busy'
  | 'actor'
  | 'hands'
  | 'battery'
  | 'capsule'
  | 'evidence'
  | 'identity'
  | 'recipe'
  | 'frequency'
  | 'anchor'
  | 'range'
  | 'los'
  | GhostDefinition['capture']['condition'];
export interface GhostWorld {
  actors(): readonly GhostActor[];
  stimuli(): readonly GhostStimulus[];
  lineOfSight(from: MapPosition, to: MapPosition): boolean;
  segmentClear(from: MapPosition, to: MapPosition): boolean;
  /** Number of open room portals; null means disconnected. */
  portalHops(fromRoom: string, toRoom: string): number | null;
  roomAt(position: MapPosition): string;
  lightAt(position: MapPosition): number;
  captureContext(ghost: GhostInstance, actorId: string): GhostCaptureContext | null;
  reserveCapture(ghostId: string, actorId: string): boolean;
  releaseCapture(ghostId: string, actorId: string): void;
  /** Atomic WorldAI → capsule custody; false leaves the ghost in the world. */
  sealCapture(ghostId: string, actorId: string): boolean;
  effect(effect: GhostEffect, active: boolean): void;
  damage(actorId: string, amount: number, eventId: string): void;
}
export interface GhostSpawnRequest {
  readonly id: string;
  readonly definitionId: string;
  readonly nodeId: string;
}
export interface GhostNavigationOptions {
  readonly graph: NavigationGraph;
  readonly segmentClear: (from: MapPosition, to: MapPosition) => boolean;
}
