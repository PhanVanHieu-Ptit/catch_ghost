import { createStore } from 'zustand/vanilla';
import { defaultSimulationConfig } from '@da-hanh/content';
import type { PlayerState, PrototypeEvent } from '@da-hanh/game-core';
export interface SessionSnapshot {
  fixedStepHz: number;
  fps: number;
  frameMs: number;
  drawCalls: number;
  entityCount: number;
  colliderCount: number;
  droppedSeconds: number;
  x: number;
  y: number;
  z: number;
  target: 'door' | 'pickup' | 'end' | null;
  collected: boolean;
  completed: boolean;
  event: PrototypeEvent | null;
  playerState: PlayerState;
  stamina: number;
  grounded: boolean;
}
export function createSessionStore() {
  return createStore<SessionSnapshot>(() => ({
    fixedStepHz: defaultSimulationConfig.fixedStepHz,
    fps: 0,
    frameMs: 0,
    drawCalls: 0,
    entityCount: 0,
    colliderCount: 0,
    droppedSeconds: 0,
    x: 0,
    y: 0,
    z: 3.5,
    target: null,
    collected: false,
    completed: false,
    event: null,
    playerState: 'Idle',
    stamina: 100,
    grounded: false,
  }));
}
