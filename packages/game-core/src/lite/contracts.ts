import type { GhostState, LitePhase, LiteResult, Vector3 } from '@da-hanh/shared';

export type LiteNotice =
  | 'ready'
  | 'bagFull'
  | 'overweight'
  | 'blocked'
  | 'seen'
  | 'collecting'
  | 'collected'
  | 'rattle'
  | 'door'
  | 'hidden'
  | 'exposed'
  | 'dropped'
  | 'lightOn'
  | 'lightOff'
  | 'batteryEmpty'
  | 'hit'
  | 'extractionStarted'
  | 'extractionCanceled'
  | 'confirmEarly';
export interface LiteFrame {
  readonly position: Vector3;
  readonly eyeY: number;
  readonly yaw: number;
  readonly crouched: boolean;
  readonly running: boolean;
  readonly footstep: boolean;
  readonly target: string | null;
}
export interface LitePrompt {
  readonly target: string;
  readonly action: 'pickup' | 'door' | 'hide' | 'leaveHide' | 'extract';
  readonly disabled: 'bagFull' | 'overweight' | 'seen' | null;
  /** Detached presentation data, revealed only for the reachable, visible pickup target. */
  readonly item?: {
    readonly definitionId: string;
    readonly value: number;
    readonly weight: number;
    readonly behavior: 'rattle' | 'glow' | 'quiet';
  };
}
export interface LiteSnapshot {
  readonly phase: LitePhase;
  readonly health: number;
  readonly battery: number;
  readonly flashlight: boolean;
  readonly remaining: number;
  readonly value: number;
  readonly weight: number;
  readonly bag: readonly { id: string; definitionId: string; weight: number; value: number }[];
  readonly hidden: boolean;
  readonly hideRemaining: number;
  readonly extraction: number;
  readonly pickup: number;
  readonly earlyConfirmation: boolean;
  readonly prompt: LitePrompt | null;
  readonly notice: LiteNotice;
  readonly eventId: number;
  readonly enemy: GhostState;
  readonly result: LiteResult | null;
}
/** Local v1 events; sequence is monotonic within runId, time uses simulation seconds.
 * Notification only: consumers cannot use these as online reward/command authority. */
export interface LiteEvents {
  notice: {
    readonly runId: string;
    readonly sequence: number;
    readonly time: number;
    readonly notice: LiteNotice;
  };
  finished: LiteResult;
}
