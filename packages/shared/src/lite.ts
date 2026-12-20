import type { Vector3 } from './index.js';

export type LiteKit = 'carrier' | 'quiet';
export type LiteOutcome = 'Success' | 'Withdrawn' | 'Dead' | 'Timeout' | 'Abandoned';
export type LitePhase = 'Preparing' | 'Exploring' | 'Extracting' | 'Results';
export type LiteBox = {
  readonly id: string;
  readonly position: readonly [number, number, number];
  readonly size: readonly [number, number, number];
  readonly color: string;
  readonly kind: 'wall' | 'cover' | 'door';
};
export interface LiteConfig {
  readonly version: string;
  readonly fixedStepHz: number;
  readonly runtime: { readonly maxCatchupSteps: number; readonly hudHz: number };
  readonly world: {
    readonly doorLift: number;
    readonly doorClearanceX: number;
    readonly doorClearanceZ: number;
    readonly dropHeight: number;
    readonly lootSize: readonly [number, number, number];
    readonly hidingSize: readonly [number, number, number];
    readonly switchSize: readonly [number, number, number];
    readonly switchOffset: readonly [number, number, number];
    readonly exitSize: readonly [number, number, number];
  };
  readonly deadlineSeconds: number;
  readonly health: number;
  readonly quota: number;
  readonly reach: number;
  readonly channelDrift: number;
  readonly dropDistance: number;
  readonly unlitVisibility: number;
  readonly glowVisibility: number;
  readonly pickupSeconds: number;
  readonly extractionSeconds: number;
  readonly extractionRadius: number;
  readonly hideSeconds: number;
  readonly batteryDrain: number;
  readonly damageGrace: number;
  readonly movement: {
    readonly walkSpeed: number;
    readonly sprintSpeed: number;
    readonly crouchSpeed: number;
    readonly softLoad: number;
    readonly hardLoad: number;
    readonly minLoadSpeed: number;
  };
  readonly noise: {
    readonly walk: number;
    readonly sprint: number;
    readonly crouch: number;
    readonly door: number;
    readonly pickup: number;
    readonly drop: number;
    readonly expiry: number;
    readonly pulseSeconds: number;
  };
  readonly enemy: {
    readonly definitionId: string;
    readonly visionRange: number;
    readonly patrolSpeed: number;
    readonly chaseSpeed: number;
    readonly attackDamage: number;
    readonly windupSeconds: number;
    readonly alertSeconds: number;
    readonly wakeSeconds: number;
    readonly spawnDistance: number;
    readonly hearingMultiplier: number;
    readonly memorySeconds: number;
    readonly radius: number;
    readonly height: number;
  };
  readonly kits: Readonly<
    Record<
      LiteKit,
      {
        readonly slots: number;
        readonly maxWeight: number;
        readonly noiseMultiplier: number;
      }
    >
  >;
  readonly artifacts: readonly {
    readonly definitionId: string;
    readonly value: number;
    readonly weight: number;
    readonly behavior: 'rattle' | 'glow' | 'quiet';
    readonly color: string;
  }[];
  readonly map: {
    readonly player: readonly [number, number, number];
    readonly exit: readonly [number, number, number];
    readonly floor: LiteBox;
    readonly boxes: readonly LiteBox[];
    readonly hiding: readonly {
      readonly id: string;
      readonly position: readonly [number, number, number];
    }[];
    readonly lootSockets: readonly (readonly [number, number, number])[];
    readonly ghostSockets: readonly (readonly [number, number])[];
    readonly navigation: {
      readonly min: readonly [number, number];
      readonly max: readonly [number, number];
      readonly spacing: number;
    };
  };
}
export interface LiteLoot {
  readonly id: string;
  readonly definitionId: string;
  readonly value: number;
  readonly weight: number;
  readonly behavior: 'rattle' | 'glow' | 'quiet';
  readonly color: string;
  position: { x: number; y: number; z: number };
  custody: 'world' | 'bag' | 'extracted' | 'lost';
}
export interface LiteResult {
  readonly runId: string;
  readonly version: string;
  readonly seed: string;
  readonly kit: LiteKit;
  readonly outcome: LiteOutcome;
  readonly elapsed: number;
  readonly health: number;
  readonly value: number;
  readonly quota: number;
  readonly items: readonly {
    readonly id: string;
    readonly definitionId: string;
    readonly value: number;
  }[];
}
/** Authority-owned query port. A local solo adapter is not an online reward authority. */
export interface LiteWorld {
  lineOfSight(from: Vector3, to: Vector3, ignore?: string): boolean;
  segmentClear(from: { x: number; z: number }, to: { x: number; z: number }): boolean;
  removeLoot(id: string): void;
  placeLoot(item: LiteLoot, position: Vector3): boolean;
  door(id: string, open: boolean): boolean;
}
