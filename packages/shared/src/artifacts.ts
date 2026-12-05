import type { Vector3 } from './index.js';

export const artifactRarities = [
  'Common',
  'Uncommon',
  'Rare',
  'Epic',
  'Legendary',
  'Anomalous',
] as const;
export type ArtifactRarity = (typeof artifactRarities)[number];
export const artifactBehaviorTypes = [
  'randomAudio',
  'selfMove',
  'weightShift',
  'light',
  'attractSpirit',
  'interference',
  'illusion',
  'teleport',
  'environment',
] as const;
export type ArtifactBehaviorType = (typeof artifactBehaviorTypes)[number];
export interface BehaviorTiming {
  readonly interval: readonly [number, number];
  readonly chance: number;
  readonly duration: number;
  readonly whileCarried: boolean;
}
export type ArtifactBehavior = BehaviorTiming &
  (
    | { readonly type: 'randomAudio'; readonly radius: number }
    | { readonly type: 'selfMove'; readonly radius: number; readonly speed: number }
    | { readonly type: 'weightShift'; readonly multiplier: readonly [number, number] }
    | {
        readonly type: 'light';
        readonly intensity: number;
        readonly radius: number;
        readonly color: string;
      }
    | { readonly type: 'attractSpirit'; readonly radius: number; readonly strength: number }
    | { readonly type: 'interference'; readonly radius: number; readonly strength: number }
    | { readonly type: 'illusion'; readonly radius: number; readonly count: number }
    | { readonly type: 'teleport'; readonly radius: number; readonly attempts: number }
    | {
        readonly type: 'environment';
        readonly event: 'lightDim' | 'pipeKnock';
        readonly radius: number;
        readonly strength: number;
      }
  );
export interface ArtifactDefinition {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly rarity: ArtifactRarity;
  readonly value: number;
  readonly weight: number;
  readonly size: readonly [number, number, number];
  readonly durability: number;
  readonly anomalyContribution: number;
  readonly behaviorType: ArtifactBehaviorType;
  readonly behaviors: readonly ArtifactBehavior[];
  readonly spawnRules: {
    readonly locations: readonly string[];
    readonly areas: readonly string[];
    readonly minAnomaly: number;
    readonly maxAnomaly: number;
    readonly minPlayers: number;
    readonly maxPerMission: number;
    readonly weight: number;
  };
  readonly model: {
    readonly primitive: 'box' | 'sphere' | 'cylinder';
    readonly color: string;
    readonly emissive: string;
  };
  readonly audio: {
    readonly waveform: 'sine' | 'triangle';
    readonly frequency: number;
    readonly duration: number;
    readonly gain: number;
    readonly caption: string;
  };
  readonly interactionRules: {
    readonly inspect: boolean;
    readonly pickup: boolean;
    readonly carriers: 1 | 2;
    readonly twoHanded: boolean;
    readonly depositSeconds: number;
    readonly minimumExtractDurability: number;
  };
}
export interface ArtifactTuning {
  readonly rarities: Readonly<
    Record<ArtifactRarity, { readonly spawnWeight: number; readonly valueMultiplier: number }>
  >;
  readonly valueFloor: number;
  readonly extraction: {
    readonly radius: number;
    readonly launchSeconds: number;
    readonly deadlineSeconds: number;
    readonly quota: number;
  };
  readonly maxStepSeconds: number;
}
export interface ArtifactCatalog {
  readonly schemaVersion: 1;
  readonly contentVersion: string;
  readonly tuning: ArtifactTuning;
  readonly artifacts: readonly ArtifactDefinition[];
  readonly strings: {
    readonly vi: Readonly<Record<string, string>>;
    readonly en: Readonly<Record<string, string>>;
  };
}
export type ArtifactCustody = 'world' | 'carried' | 'escrow' | 'extracted' | 'lost';
export interface ArtifactInstance {
  readonly id: string;
  readonly definitionId: string;
  readonly missionId: string;
  readonly origin: Vector3;
  position: { x: number; y: number; z: number };
  durability: number;
  weight: number;
  custody: ArtifactCustody;
  owners: string[];
}
