import type { SessionLifecycle } from '../runtime/SessionLifecycle.js';
import type { StoreApi } from 'zustand/vanilla';
import type {
  Entity,
  EngineInput,
  LiteSnapshot,
  LiteFixtures,
  PlayerController,
  LiteRun,
} from '@da-hanh/game-core';
import type { GhostInstance, LiteConfig, LiteKit, LiteLoot, Vector3 } from '@da-hanh/shared';
import type { InputManager } from '../input/InputManager.js';
import type { CameraClip } from '../rendering/CameraController.js';

export interface LiteView extends LiteSnapshot {
  readonly playerState: PlayerController['state'];
  readonly stamina: number;
  readonly position: string;
  readonly yaw: number;
  readonly pitch: number;
}
export type InputPreferences = Pick<InputManager, 'reset' | 'bindings' | 'setSensitivity'>;
export type JoystickInput = Pick<InputManager, 'joystick' | 'release'>;
export type SessionInput = InputPreferences &
  JoystickInput &
  Pick<InputManager, 'focus' | 'command' | 'touch'>;
export type CameraMotion = Pick<PlayerController, 'config' | 'grounded' | 'moving' | 'distance'>;
type RenderEntity = Readonly<Omit<Entity, 'position' | 'previous'>> & {
  readonly position: Vector3;
  readonly previous: Vector3;
};

/** Stable references for frame rendering. No mutation or gameplay commands exposed. */
export interface LiteSceneState {
  readonly registry: {
    readonly entities: ReadonlyMap<string, RenderEntity>;
    require(id: string): RenderEntity;
  };
  readonly motor: Readonly<CameraMotion>;
  readonly input: Readonly<EngineInput>;
  readonly run: Readonly<Pick<LiteRun, 'config' | 'light' | 'flashlight' | 'hidden' | 'active'>> & {
    readonly layout: { readonly loot: readonly Readonly<LiteLoot>[] };
    readonly ghosts: { readonly ghosts: ReadonlyMap<string, Readonly<GhostInstance>> };
  };
  readonly fixtures: LiteFixtures;
  readonly previousGhost: { readonly x: number; readonly z: number };
  eyeOffset(): number;
  readonly clipCamera: CameraClip;
}

/** UI commands and discrete read model, independent of the concrete session and Rapier. */
export interface LiteSessionController {
  readonly lifecycle: Pick<SessionLifecycle, 'store'>;
  readonly config: LiteConfig;
  readonly seed: string;
  readonly kit: LiteKit;
  readonly maxStamina: number;
  readonly audioRunning: boolean;
  readonly store: Pick<StoreApi<LiteView>, 'getState' | 'getInitialState' | 'subscribe'>;
  readonly input: SessionInput;
  readonly render: LiteSceneState;
  attach(canvas: HTMLCanvasElement): void;
  tick(delta: number): number;
  confirmEarly(value: boolean): void;
  drop(id: string): void;
  abandon(): void;
  setPaused(paused: boolean): void;
  toggleAudio(): void;
  fail(): void;
  dispose(): void;
}
