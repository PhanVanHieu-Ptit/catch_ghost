import type { StoreApi } from 'zustand/vanilla';
import type { MiniRun } from '@da-hanh/game-core';
import type { MiniPoint, MiniView, MiniStoryView } from '@da-hanh/shared';
import type { MiniInput } from '../input/MiniInput.js';
export interface MiniSessionView extends MiniView {
  readonly story: MiniStoryView;
  readonly ready: boolean;
  readonly paused: boolean;
  readonly error: boolean;
  readonly audio: boolean;
}
export interface MiniSessionController {
  readonly run: Readonly<MiniRun>;
  readonly input: Pick<MiniInput, 'joystick' | 'release' | 'press' | 'focus' | 'command'>;
  readonly store: Pick<StoreApi<MiniSessionView>, 'getState' | 'getInitialState' | 'subscribe'>;
  attach(canvas: HTMLCanvasElement): void;
  tick(dt: number): number;
  moveTo(point: MiniPoint): void;
  pause(value: boolean): void;
  drop(id: string): void;
  confirmEarly(value: boolean): void;
  abandon(): void;
  toggleAudio(): void;
  fail(): void;
  dispose(): void;
}
