import { type Disposable, type Vector3 } from '@da-hanh/shared';

/** Rapier belongs in an adapter. Core owns no engine handles or browser resources. */
export interface PhysicsPort extends Disposable {
  step(deltaSeconds: number): void;
  raycast(origin: Vector3, direction: Vector3, maxDistance: number): Vector3 | null;
}

/** Input adapters translate devices into intentions, never authoritative coordinates. */
export interface InputIntent {
  readonly sequence: number;
  readonly moveX: number;
  readonly moveZ: number;
}

export * from './core/loop.js';
export * from './core/events.js';
export * from './core/lifecycle.js';

export * from './engine.js';
export * from './player.js';

export * from './interaction.js';
export * from './objects.js';
export * from './map/index.js';
export * from './artifacts/index.js';
export * from './ghosts/index.js';
export * from './resonance.js';
export * from './capture-bench.js';
export * from './anomaly.js';
export * from './anomaly-environment.js';
export * from './inventory.js';
export * from './inventory-bench.js';
export * from './missions.js';
export * from './mission-settlement.js';
export * from './characters.js';
export * from './base.js';
export * from './economy.js';
export * from './network.js';

export * from './cooperation.js';

export * from './content-rules.js';

export * from './story.js';
export * from './lite/layout.js';
export * from './lite/run.js';
export * from './lite/fixtures.js';
export * from './mini2d/geometry.js';
export * from './mini2d/run.js';
export * from './mini2d/story.js';
