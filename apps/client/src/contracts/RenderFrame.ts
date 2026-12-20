import type { EngineInput } from '@da-hanh/game-core';

/** Reused output from the sandbox clock; renderer consumes it without owning simulation. */
export interface RenderFrame {
  alpha: number;
  input: EngineInput;
  paused: boolean;
}
