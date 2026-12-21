import { SessionLifecycle } from './SessionLifecycle.js';
import { bindSessionRuntime } from './bindSessionRuntime.js';
import { ArtifactSession, artifactPrototype } from './ArtifactSession.js';
import { GameLoop, PrototypeSimulation, type PrototypeEvent } from '@da-hanh/game-core';
import { defaultSimulationConfig, prototypeDefinition } from '@da-hanh/content';
import { PhysicsWorld, preloadPhysics } from '../physics/PhysicsWorld.js';
import { InputManager } from '../input/InputManager.js';
import { AssetManager } from '../rendering/AssetManager.js';
import { AudioManager } from '../audio/AudioManager.js';
import { createSessionStore } from './sessionStore.js';
import type { RenderFrame } from '../contracts/RenderFrame.js';

/** Composition root and session lifecycle. Each restart gets an isolated world and cache. */
export class SceneManager {
  readonly lifecycle;
  private readonly resources;
  private constructor(signal: AbortSignal) {
    this.lifecycle = SessionLifecycle.begin(signal);
    this.resources = this.lifecycle.resources;
    try {
      this.assets = this.resources.own(new AssetManager());
      this.input = this.resources.own(new InputManager());
      this.audio = this.resources.own(new AudioManager());
      this.frame = { alpha: 0, input: this.input.state, paused: true };
    } catch (error) {
      this.lifecycle.fail();
      throw error;
    }
  }
  readonly assets;
  readonly input;
  readonly audio;
  physics!: PhysicsWorld;
  simulation!: PrototypeSimulation;
  loop!: GameLoop;
  artifacts: ArtifactSession | undefined;
  readonly store = createSessionStore();
  private readonly frame: RenderFrame;
  private captionHoldUntil = 0;
  private extractionBeat: number | null = null;
  private frameCount = 0;
  private frameElapsed = 0;
  get disposed(): boolean {
    return this.resources.disposed;
  }
  readonly tick = (delta: number, calls: number): RenderFrame => {
    if (this.disposed || !this.lifecycle.running) {
      this.frame.paused = true;
      return this.frame;
    }
    try {
      this.frame.alpha = this.loop.advance(delta);
    } catch {
      this.fail();
      this.frame.paused = true;
      return this.frame;
    }
    this.frame.paused = this.loop.paused || this.simulation.completed;
    this.frameElapsed += delta;
    this.frameCount++;
    if (this.frameElapsed >= 0.25 || this.simulation.completed) {
      const sim = this.simulation;
      const target = sim.interaction.target
        ? sim.registry.require(sim.interaction.target).definition.kind
        : null;
      const held = sim.objects.held('player');
      const inspected = sim.inspected ? sim.objects.objects.get(sim.inspected) : null;
      const targetCargo = sim.interaction.target
        ? sim.objects.objects.get(sim.interaction.target)
        : null;
      this.store.setState({
        prompt: sim.interaction.prompt,
        loadKg: sim.objects.load('player'),
        held: held
          ? {
              id: held.id,
              definition: held.definition,
              durability: held.durability,
              waiting: held.state === 'waiting',
            }
          : null,
        inspected: inspected
          ? { definition: inspected.definition, durability: inspected.durability }
          : null,
        targetCargo: targetCargo
          ? { definition: targetCargo.definition, durability: targetCargo.durability }
          : null,
        device: sim.interaction.target ? (sim.devices.get(sim.interaction.target) ?? null) : null,
        canPlace: sim.objects.preview('player', sim.config.reach)?.valid ?? false,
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
            : target === 'door' || target === 'pickup' || target === 'end' || target === 'device'
              ? target
              : null,
        doorOpen: sim.doorOpen,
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
  readonly debug = () =>
    this.disposed
      ? { vertices: new Float32Array(), colors: new Float32Array() }
      : this.physics.debug();
  readonly attach = (canvas: HTMLCanvasElement) => {
    if (this.disposed) return;
    this.input.attach(canvas);
    canvas.focus({ preventScroll: true });
    this.start();
  };
  start(): void {
    if (!this.disposed) this.lifecycle.start();
  }
  static async load(
    progress: (completed: number, total: number) => void,
    event: (event: PrototypeEvent) => void,
    signal: AbortSignal,
    artifactId?: string,
  ): Promise<SceneManager> {
    if (signal.aborted) throw new Error('Session cancelled');
    const config = artifactId ? artifactPrototype(artifactId) : prototypeDefinition;
    const session = new SceneManager(signal);
    const ensureLive = () => {
      if (signal.aborted || session.disposed) throw new Error('Session cancelled');
    };
    try {
      progress(0, 3);
      ensureLive();
      await preloadPhysics();
      ensureLive();
      progress(1, 3);
      ensureLive();
      await session.assets.preload(config);
      ensureLive();
      progress(2, 3);
      ensureLive();
      session.physics = session.resources.own(new PhysicsWorld(config));
      session.simulation = session.resources.own(
        new PrototypeSimulation(config, session.physics, (value) => {
          const sim = session.simulation;
          if (sim) {
            session.audio.setListener(
              { ...sim.player.position, y: sim.player.position.y + sim.eyeOffset },
              session.input.state.yaw,
            );
            if (value === 'footstep') {
              const surfaceId = session.physics.trace(
                sim.player.position,
                { x: 0, y: -1, z: 0 },
                2,
              );
              const material = surfaceId
                ? sim.registry.entities.get(surfaceId)?.definition.audioSurface
                : undefined;
              session.audio.footstep(material ?? 'concrete');
            } else {
              const source =
                value === 'door'
                  ? sim.door.position
                  : sim.interaction.target
                    ? sim.registry.entities.get(sim.interaction.target)?.position
                    : undefined;
              session.audio.cue(value, source ? { position: source } : {});
            }
          }
          // Keep contextual cues readable instead of immediately replacing them with footsteps.
          const now = session.simulation?.time ?? 0;
          if (value !== 'footstep' || now >= session.captionHoldUntil) {
            session.store.setState({ event: value });
            if (value !== 'footstep') session.captionHoldUntil = now + 1.2;
          }
          event(value);
        }),
      );
      session.audio.setOcclusionQuery((a, b) => {
        const dx = b.x - a.x,
          dy = b.y - a.y,
          dz = b.z - a.z,
          length = Math.hypot(dx, dy, dz);
        if (length < 0.2) return false;
        const hit = session.physics.trace(
          a,
          { x: dx / length, y: dy / length, z: dz / length },
          Math.max(0, length - 0.3),
        );
        const kind = hit
          ? session.simulation.registry.entities.get(hit)?.definition.kind
          : undefined;
        return kind === 'solid' || kind === 'door';
      });
      if (artifactId)
        session.artifacts = session.resources.own(
          new ArtifactSession(session.simulation, session.physics, session.audio, artifactId),
        );
      session.loop = session.resources.own(
        new GameLoop(defaultSimulationConfig, (seconds) => {
          if (!session.lifecycle.running || session.simulation.completed) return;
          session.audio.setListener(
            {
              ...session.simulation.player.position,
              y: session.simulation.player.position.y + session.simulation.eyeOffset,
            },
            session.input.state.yaw,
          );
          session.simulation.step(seconds, session.input.sample());
          session.audio.setMusic(
            session.simulation.completed ||
              (session.artifacts?.extraction.countdown !== null &&
                session.artifacts?.extraction.countdown !== undefined)
              ? 'extraction'
              : 'calm',
          );
          session.artifacts?.step(seconds);
          const countdown = session.artifacts?.extraction.countdown ?? null;
          const beat = countdown === null ? null : Math.ceil(countdown);
          if (beat !== null && beat !== session.extractionBeat) {
            session.audio.play(session.extractionBeat === null ? 'extraction' : 'countdown');
            session.audio.setMusic('extraction');
          }
          session.extractionBeat = beat;
          session.lifecycle.transition(
            session.simulation.completed ? 'RESULT' : countdown !== null ? 'EXTRACTING' : 'PLAYING',
          );
        }),
      );
      progress(3, 3);
      ensureLive();
      session.lifecycle.transition('READY');
      bindSessionRuntime(session.lifecycle, session);
      return session;
    } catch (error) {
      session.fail();
      throw error;
    }
  }
  setPaused(value: boolean): void {
    if (this.disposed) return;
    this.lifecycle.setPaused(value);
    this.frame.paused = !this.lifecycle.running;
  }
  fail(): void {
    this.lifecycle.fail();
  }
  dispose(): void {
    this.lifecycle.dispose();
  }
}
