import { GameLoop, PrototypeSimulation, type PrototypeEvent } from '@da-hanh/game-core';
import { defaultSimulationConfig, prototypeDefinition } from '@da-hanh/content';
import { PhysicsWorld, preloadPhysics } from '../physics/PhysicsWorld';
import { InputManager } from '../input/InputManager';
import { AssetManager } from '../rendering/AssetManager';
import { AudioManager } from '../rendering/AudioManager';
import { createSessionStore } from './sessionStore';
import type { RenderFrame } from '../rendering/GameCanvas';

/** Composition root and session lifecycle. Each restart gets an isolated world and cache. */
export class SceneManager {
  readonly assets = new AssetManager();
  readonly input = new InputManager();
  readonly audio = new AudioManager();
  physics!: PhysicsWorld;
  simulation!: PrototypeSimulation;
  loop!: GameLoop;
  readonly store = createSessionStore();
  private readonly frame: RenderFrame = { alpha: 0, input: this.input.state, paused: false };
  private frameCount = 0;
  private frameElapsed = 0;
  disposed = false;
  readonly tick = (delta: number, calls: number): RenderFrame => {
    this.frame.alpha = this.loop.advance(delta);
    this.frame.paused = this.loop.paused || this.simulation.completed;
    this.frameElapsed += delta;
    this.frameCount++;
    if (this.frameElapsed >= 0.25) {
      const sim = this.simulation;
      const target = sim.interaction.target
        ? sim.registry.require(sim.interaction.target).definition.kind
        : null;
      this.store.setState({
        fps: this.frameCount / this.frameElapsed,
        frameMs: (this.frameElapsed * 1000) / this.frameCount,
        drawCalls: calls,
        entityCount: sim.registry.count,
        colliderCount: this.physics.colliderCount,
        droppedSeconds: this.loop.droppedSeconds,
        x: sim.player.position.x,
        y: sim.player.position.y,
        z: sim.player.position.z,
        target:
          target === 'door-switch'
            ? 'door'
            : target === 'door' || target === 'pickup' || target === 'end'
              ? target
              : null,
        collected: sim.collected,
        completed: sim.completed,
        playerState: sim.controller.state,
        stamina: sim.controller.stamina,
        grounded: sim.controller.grounded,
      });
      this.frameCount = 0;
      this.frameElapsed = 0;
    }
    return this.frame;
  };
  readonly debug = () => this.physics.debug();
  readonly attach = (canvas: HTMLCanvasElement) => {
    this.input.attach(canvas);
    canvas.focus({ preventScroll: true });
  };
  static async load(
    progress: (completed: number, total: number) => void,
    event: (event: PrototypeEvent) => void,
    signal: AbortSignal,
  ): Promise<SceneManager> {
    const session = new SceneManager();
    const abort = () => session.dispose();
    signal.addEventListener('abort', abort, { once: true });
    try {
      progress(0, 3);
      await preloadPhysics();
      if (signal.aborted) throw new Error('Session cancelled');
      progress(1, 3);
      await session.assets.preload(prototypeDefinition);
      if (signal.aborted) throw new Error('Session cancelled');
      progress(2, 3);
      session.physics = new PhysicsWorld(prototypeDefinition);
      session.simulation = new PrototypeSimulation(
        prototypeDefinition,
        session.physics,
        (value) => {
          session.audio.cue(value);
          session.store.setState({ event: value });
          event(value);
        },
      );
      session.loop = new GameLoop(defaultSimulationConfig, (seconds) =>
        session.simulation.step(seconds, session.input.sample()),
      );
      progress(3, 3);
      return session;
    } catch (error) {
      session.dispose();
      throw error;
    } finally {
      signal.removeEventListener('abort', abort);
    }
  }
  setPaused(value: boolean): void {
    this.loop.setPaused(value);
    this.input.setEnabled(!value);
    if (value) this.audio.pause();
  }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.input.dispose();
    this.audio.dispose();
    this.assets.dispose();
    this.physics?.dispose();
    this.simulation?.registry.dispose();
  }
}
