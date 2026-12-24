import { SessionLifecycle } from './SessionLifecycle.js';
import { bindSessionRuntime } from './bindSessionRuntime.js';
import { createStore } from 'zustand/vanilla';
import { liteConfig, ghostCatalog } from '@da-hanh/content';
import {
  EntityRegistry,
  GameLoop,
  LiteRun,
  PlayerController,
  createLiteLayout,
  createLiteFixtures,
  type PrototypeDefinition,
} from '@da-hanh/game-core';
import type { LiteConfig, LiteKit } from '@da-hanh/shared';
import { InputManager } from '../input/InputManager.js';
import { PhysicsWorld, preloadPhysics } from '../physics/PhysicsWorld.js';
import { AudioManager, setAudioEnabled } from '../audio/AudioManager.js';
import { LiteAudioPresenter } from '../audio/LiteAudioPresenter.js';
import { LiteWorldAdapter, liteWorldDefinition } from '../world/LiteWorld.js';
import type { LiteView, LiteSessionController, LiteSceneState } from '../contracts/LiteSession.js';
import { audit, auditEnabled } from '../performance/frame-observations.js';

export type { LiteView } from '../contracts/LiteSession.js';
export { liteWorldDefinition } from '../world/LiteWorld.js';

/** One session owns one real Rapier world, input, clock, core run and audio graph. */
export class LiteSession implements LiteSessionController {
  private readonly resources;
  readonly input;
  readonly audio;
  readonly physics: PhysicsWorld;
  readonly definition: PrototypeDefinition;
  readonly registry: EntityRegistry;
  readonly motor: PlayerController;
  readonly run: LiteRun;
  readonly store;
  readonly loop: GameLoop;
  readonly render: LiteSceneState;
  readonly fixtures;
  private readonly presenter: LiteAudioPresenter;
  readonly previousGhost = { x: 0, z: 0 };
  private publishTime = 0;
  get disposed(): boolean {
    return this.resources.disposed;
  }
  get seed(): string {
    return this.run.seed;
  }
  get kit(): LiteKit {
    return this.run.kit;
  }
  get maxStamina(): number {
    return this.motor.config.maxStamina;
  }
  get audioRunning(): boolean {
    return this.audio.running;
  }
  private constructor(
    seed: string,
    kit: LiteKit,
    readonly config: LiteConfig,
    readonly lifecycle: SessionLifecycle,
  ) {
    this.resources = lifecycle.resources;
    try {
      this.input = this.resources.own(new InputManager());
      this.audio = this.resources.own(new AudioManager());
      const layout = createLiteLayout(config, seed);
      this.fixtures = createLiteFixtures(config, layout);
      this.definition = liteWorldDefinition(config, layout, this.fixtures);
      this.registry = this.resources.own(new EntityRegistry(this.definition.entities));
      this.motor = new PlayerController(this.definition.controller, this.definition.gravity);
      this.physics = this.resources.own(new PhysicsWorld(this.definition));
      const world = new LiteWorldAdapter(config, this.registry, this.physics, () =>
        [...this.run.ghosts.ghosts.values()].map((ghost) => ghost.position),
      ).port;
      this.run = this.resources.own(
        new LiteRun(config, seed, kit, crypto.randomUUID(), world, ghostCatalog, layout),
      );
      this.presenter = this.resources.own(new LiteAudioPresenter(this.audio, this.run));
      for (const [id, open] of this.run.doors) world.door(id, open);
      const entrance = this.registry.require(this.run.layout.initiallyOpen).position;
      this.input.state.yaw = Math.atan2(
        this.run.position.x - entrance.x,
        this.run.position.z - entrance.z,
      );
      this.physics.step(1 / config.fixedStepHz);
      this.physics.readPosition('player', this.registry.require('player').position);
      this.loop = this.resources.own(
        new GameLoop(
          { fixedStepHz: config.fixedStepHz, maxCatchupSteps: config.runtime.maxCatchupSteps },
          (dt) => this.step(dt),
        ),
      );
      this.store = createStore<LiteView>(() => this.snapshot());
      this.render = {
        registry: this.registry,
        motor: this.motor,
        input: this.input.state,
        run: this.run,
        fixtures: this.fixtures,
        previousGhost: this.previousGhost,
        eyeOffset: () => this.eyeOffset,
        clipCamera: this.physics.clipCamera,
      };
      this.audio.setOcclusionQuery((a, b) => !this.physics.lineOfSight(a, b));
      lifecycle.transition('READY');
      bindSessionRuntime(lifecycle, this);
      if (auditEnabled) {
        audit.gauge('liteSessionActive', 1);
        this.resources.own({ dispose: () => audit.gauge('liteSessionActive', 0) });
      }
    } catch (error) {
      lifecycle.fail();
      throw error;
    }
  }
  static async load(
    seed: string,
    kit: LiteKit,
    signal: AbortSignal,
    config = liteConfig,
  ): Promise<LiteSession> {
    const lifecycle = SessionLifecycle.begin(signal);
    try {
      await preloadPhysics();
      if (signal.aborted || lifecycle.resources.disposed) throw new Error('Lite loading canceled');
      return new LiteSession(seed, kit, config, lifecycle);
    } catch (error) {
      lifecycle.fail();
      throw error;
    }
  }
  start(): void {
    if (this.disposed || !this.lifecycle.start()) return;
    try {
      this.run.start();
      const ghost = this.run.ghosts.ghosts.get('lite-spirit')!;
      Object.assign(this.previousGhost, ghost.position);
      this.publish();
    } catch {
      this.fail();
    }
  }

  readonly attach = (canvas: HTMLCanvasElement): void => {
    if (this.disposed) return;
    this.input.attach(canvas);
    this.input.focus();
    this.start();
  };
  readonly tick = (delta: number): number => {
    if (this.disposed || !this.lifecycle.running) return 1;
    try {
      return this.loop.advance(delta);
    } catch {
      this.fail();
      return 1;
    }
  };

  get eyeOffset(): number {
    return (
      this.definition.eyeOffset -
      (this.motor.crouched
        ? 2 * (this.definition.playerHalfHeight - this.definition.controller.crouchHalfHeight)
        : 0)
    );
  }
  private step(dt: number): void {
    if (!this.lifecycle.running || !this.run.active) return;
    const player = this.registry.require('player'),
      ghost = this.run.ghosts.ghosts.get('lite-spirit');
    Object.assign(player.previous, player.position);
    if (ghost) Object.assign(this.previousGhost, ghost.position);
    for (const [id] of this.run.doors)
      Object.assign(this.registry.require(id).previous, this.registry.require(id).position);
    const input = this.input.sample();
    this.syncMotorActivity();
    this.physics.movePlayer(this.motor.prepare(dt, input, this.physics));
    this.physics.step(dt);
    this.physics.readPosition('player', player.position);
    this.motor.resolve(
      this.physics,
      Math.hypot(player.position.x - player.previous.x, player.position.z - player.previous.z),
    );
    const eye = { ...player.position, y: player.position.y + this.eyeOffset };
    const direction = {
      x: -Math.sin(input.yaw) * Math.cos(input.pitch),
      y: Math.sin(input.pitch),
      z: -Math.cos(input.yaw) * Math.cos(input.pitch),
    };
    const target = this.physics.trace(eye, direction, this.config.reach);
    const rulesStarted = auditEnabled ? performance.now() : 0;
    this.run.step(dt, {
      position: player.position,
      eyeY: eye.y,
      yaw: input.yaw,
      crouched: this.motor.crouched,
      running: this.motor.running,
      footstep: this.motor.footstep,
      target,
    });
    if (auditEnabled) audit.record('liteRulesMs', performance.now() - rulesStarted);
    if (input.use) this.run.toggleLight();
    if (input.drop) {
      const item = this.run.bag.at(-1);
      if (item) this.run.drop(item.id);
    }
    if (input.interact) {
      const prompt = this.run.prompt();
      this.run.interact();
      if (prompt && !prompt.disabled && this.run.notice !== 'blocked')
        this.motor.beginInteraction();
    }
    this.syncMotorActivity();
    input.interact = false;
    input.use = false;
    input.drop = false;
    input.jump = false;
    input.place = false;
    input.inspect = false;
    input.rotate = false;
    input.rotateBack = false;
    this.presenter.update(eye, input.yaw, this.motor.footstep);
    this.syncPhase();
    this.publishTime += dt;
    const previous = this.store.getState();
    const prompt = this.run.prompt();
    if (
      this.publishTime >= 1 / this.config.runtime.hudHz ||
      this.run.eventId !== previous.eventId ||
      prompt?.target !== previous.prompt?.target ||
      prompt?.action !== previous.prompt?.action ||
      prompt?.disabled !== previous.prompt?.disabled ||
      this.run.phase === 'Results'
    ) {
      this.publishTime = 0;
      this.publish();
    }
  }
  private syncMotorActivity(): void {
    this.motor.setActivity({
      carrying: this.run.bag.length > 0,
      loadKg: this.run.weight,
      capturing: this.run.phase === 'Extracting',
      interacting: this.run.interacting,
      hiding: this.run.hidden,
      captured: this.run.result?.outcome === 'Dead',
    });
  }
  private snapshot(): LiteView {
    const p = this.registry.require('player').position;
    return {
      ...this.run.snapshot(),
      stamina: this.motor.stamina,
      playerState: this.motor.state,
      yaw: this.input.state.yaw,
      pitch: this.input.state.pitch,
      position: `${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}`,
    };
  }
  private syncPhase(): void {
    if (this.run.phase === 'Results') this.lifecycle.transition('RESULT');
    else if (this.lifecycle.running)
      this.lifecycle.transition(this.run.phase === 'Extracting' ? 'EXTRACTING' : 'PLAYING');
  }
  private publish(): void {
    this.syncMotorActivity();
    this.syncPhase();
    this.store.setState(this.snapshot());
  }
  confirmEarly(value: boolean): void {
    if (this.disposed || this.loop.paused) return;
    this.run.confirmEarly(value);
    this.publish();
    this.input.focus();
  }
  drop(id: string): void {
    if (this.disposed || this.loop.paused) return;
    this.run.drop(id);
    this.publish();
    this.input.focus();
  }
  abandon(): void {
    if (this.disposed) return;
    this.run.abandon();
    this.publish();
  }
  setPaused(paused: boolean): void {
    if (this.disposed) return;
    this.lifecycle.setPaused(paused);
  }
  fail(): void {
    this.lifecycle.fail();
  }

  toggleAudio(): void {
    if (this.disposed) return;
    void setAudioEnabled(!this.audio.running, this.audio).then(() => {
      if (!this.disposed) this.publish();
    });
  }
  dispose(): void {
    this.lifecycle.dispose();
  }
}
