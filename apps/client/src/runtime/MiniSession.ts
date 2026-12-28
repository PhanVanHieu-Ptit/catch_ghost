import { createStore } from 'zustand/vanilla';
import { GameLoop, MiniRun, MiniStoryRun, miniDistance } from '@da-hanh/game-core';
import { mini2dConfig, mini2dStory } from '@da-hanh/content';
import type { MiniPoint, MiniConfig, MiniStoryChapter } from '@da-hanh/shared';
import type { MiniSessionController, MiniSessionView } from '../contracts/MiniSession.js';
import { MiniInput } from '../input/MiniInput.js';
import type { Bindings } from '../config/controls.js';
import { MiniCollisionWorld } from '../physics/MiniCollisionWorld.js';
import { preloadPhysics } from '../physics/PhysicsWorld.js';
import { AudioManager, audioEnabled, setAudioEnabled } from '../audio/AudioManager.js';
export class MiniSession implements MiniSessionController {
  readonly run: MiniRun;
  private readonly narrative: MiniStoryRun;
  readonly store;
  readonly input: MiniInput;
  private readonly loop: GameLoop;
  private readonly audio = new AudioManager();
  private readonly world: MiniCollisionWorld;
  private disposed = false;
  private ready = false;
  private paused = false;
  private error = false;
  private nextHud = 0;
  private lastEvent = 0;
  private route: MiniPoint[] = [];
  static async load(
    seed: string,
    bindings: Bindings,
    signal: AbortSignal,
    config = mini2dConfig,
    chapter = mini2dStory.chapters[0]!,
  ): Promise<MiniSession> {
    await preloadPhysics();
    if (signal.aborted) throw new Error('Cancelled');
    return new MiniSession(seed, bindings, config, chapter);
  }
  private constructor(
    seed: string,
    bindings: Bindings,
    config: MiniConfig,
    chapter: MiniStoryChapter,
  ) {
    this.world = new MiniCollisionWorld(config);
    try {
      this.run = new MiniRun(config, seed, this.world, chapter);
    } catch (error) {
      this.world.dispose();
      this.audio.dispose();
      throw error;
    }
    this.narrative = new MiniStoryRun(chapter);
    this.input = new MiniInput(bindings);
    this.store = createStore<MiniSessionView>(() => ({
      ...this.run.snapshot(),
      story: this.narrative.snapshot(),
      ready: false,
      paused: false,
      error: false,
      audio: false,
    }));
    this.loop = new GameLoop({ fixedStepHz: config.fixedStepHz, maxCatchupSteps: 5 }, (dt) => {
      const intent = this.input.sample();
      if (Math.hypot(intent.x, intent.y) > 0.1 || this.run.hidden || intent.interact)
        this.route = [];
      while (this.route.length && miniDistance(this.run.position, this.route[0]!) < 5)
        this.route.shift();
      const target = this.route[0];
      if (target) {
        const dx = target.x - this.run.position.x,
          dy = target.y - this.run.position.y,
          d = Math.hypot(dx, dy);
        intent.x = dx / d;
        intent.y = dy / d;
      }
      this.run.step(dt, intent);
      this.narrative.observe(this.run);
      if (this.lastEvent !== this.run.event) {
        this.lastEvent = this.run.event;
        if (this.audio.running)
          this.audio.play(
            this.run.notice === 'hit'
              ? 'windup'
              : this.run.notice === 'alert'
                ? 'alert'
                : this.run.notice === 'collected'
                  ? 'artifact'
                  : 'ui',
            { caption: false },
          );
        this.publish();
      }
      if (this.run.result) {
        this.loop.setPaused(true);
        this.input.enabled = false;
        this.route = [];
        this.publish();
      } else if (this.run.elapsed >= this.nextHud) {
        this.nextHud = this.run.elapsed + 1 / config.hudHz;
        this.publish();
      }
    });
    this.loop.setPaused(true);
  }
  private publish() {
    if (!this.disposed)
      this.store.setState({
        ...this.run.snapshot(),
        story: this.narrative.snapshot(),
        ready: this.ready,
        paused: this.paused,
        error: this.error,
        audio: this.audio.running,
      });
  }
  attach = (canvas: HTMLCanvasElement) => {
    if (this.disposed || this.ready) return;
    this.ready = true;
    this.input.attach(canvas);
    this.loop.setPaused(this.paused);
    this.input.enabled = !this.paused;
    if (!this.paused && audioEnabled()) void this.audio.unlock().then(() => this.publish());
    this.publish();
  };
  tick = (dt: number) => (this.disposed ? 1 : this.loop.advance(dt));
  moveTo = (point: MiniPoint) => {
    if (!this.ready || this.paused || this.disposed || this.run.result || this.run.hidden) return;
    this.route = this.run.geometry.route(this.run.position, point);
    this.input.focus();
  };
  pause = (value: boolean) => {
    if (this.disposed || this.run.result) return;
    this.paused = value;
    this.loop.setPaused(value || !this.ready);
    this.input.enabled = !value && this.ready;
    this.input.reset();
    this.route = [];
    this.audio.setScenePaused(value);
    this.publish();
  };
  drop = (id: string) => {
    if (this.paused || this.disposed) return;
    this.run.drop(id);
    this.publish();
    this.input.focus();
  };
  confirmEarly = (value: boolean) => {
    if (this.paused || this.disposed) return;
    this.run.confirmEarly(value);
    this.publish();
    this.input.focus();
  };
  abandon = () => {
    if (this.disposed) return;
    this.run.finish('abandoned');
    this.loop.setPaused(true);
    this.publish();
  };
  toggleAudio = () => {
    void setAudioEnabled(!this.audio.running, this.audio).then(() => this.publish());
  };
  fail = () => {
    if (this.disposed) return;
    this.error = true;
    this.pause(true);
    this.publish();
  };
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.loop.dispose();
    this.route = [];
    this.input.dispose();
    this.audio.dispose();
    this.world.dispose();
  }
}
