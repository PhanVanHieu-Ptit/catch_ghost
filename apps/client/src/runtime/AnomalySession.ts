import { createStore } from 'zustand/vanilla';
import { anomalyLabSite, anomalyTuning, defaultSimulationConfig } from '@da-hanh/content';
import { AnomalyDirector, AnomalyEnvironment, FixedStepRunner } from '@da-hanh/game-core';
import type { AnomalyContext } from '@da-hanh/shared';

/** Playable topological environment fixture; no mission rewards or simulated remote clients. */
export class AnomalySession {
  readonly world = new AnomalyEnvironment(anomalyLabSite, anomalyTuning.effects);
  readonly director: AnomalyDirector;
  readonly store;
  private readonly runner: FixedStepRunner;
  private publishTime = 0;
  paused = false;
  private disposed = false;
  constructor(
    seed: string,
    readonly context: AnomalyContext,
    initial: number,
  ) {
    this.world.actors.set('player', anomalyLabSite.extraction);
    this.director = new AnomalyDirector(seed, { ...anomalyTuning, initial }, this.world);
    this.runner = new FixedStepRunner(defaultSimulationConfig, (dt) => {
      this.director.step(dt, { ...context, progress: this.progress });
      this.publishTime += dt;
      if (this.publishTime >= 0.1 - 1e-9) {
        this.publishTime = 0;
        this.publish();
      }
    });
    this.store = createStore(() => this.snapshot());
  }
  get room(): string {
    return this.world.actors.get('player')!;
  }
  get progress(): number {
    return (
      Number([...this.world.artifacts.values()].some((a) => a.collected)) * 0.5 +
      Number([...this.world.ghosts.values()].some((g) => g.awake)) * 0.5
    );
  }
  private get allowed(): boolean {
    return !this.disposed && !this.paused && !this.world.ended;
  }
  move(room: string): boolean {
    if (!this.allowed || !this.world.move('player', room)) return false;
    for (const id of this.world.cargo.keys()) this.world.cargo.set(id, room);
    this.publish();
    return true;
  }
  collect(): boolean {
    const item = [...this.world.artifacts].find(([, a]) => a.room === this.room && !a.collected);
    if (!this.allowed || !item) return false;
    item[1].collected = true;
    this.world.cargo.set(item[0], this.room);
    this.director.signal('artifactCollected', item[0], this.context);
    this.publish();
    return true;
  }
  wake(): boolean {
    const ghost = [...this.world.ghosts].find(
      ([, g]) => g.room === this.room && !g.awake && !g.captured,
    );
    if (!this.allowed || !ghost) return false;
    ghost[1].awake = true;
    this.director.signal('ghostAwakened', ghost[0], this.context);
    this.publish();
    return true;
  }
  anchor(): boolean {
    if (
      !this.allowed ||
      !anomalyLabSite.rooms.some((r) => r.id === this.room && r.anchor) ||
      this.world.anchors.has(this.room)
    )
      return false;
    this.world.anchors.add(this.room);
    this.director.signal('anchorActivated', this.room, this.context);
    this.publish();
    return true;
  }
  environmentPulse(): boolean {
    if (!this.allowed) return false;
    const accepted = this.director.signal('environment', 'diagnostic-pulse', this.context);
    this.publish();
    return accepted;
  }
  snapshot() {
    return {
      anomaly: this.director.snapshot(),
      room: this.room,
      links: this.world.links(),
      topology: this.world.topologyVersion,
      effects: [...this.world.effects.values()].map((e) => ({ ...e })),
      collected: [...this.world.artifacts.values()].some((a) => a.collected),
      awake: [...this.world.ghosts.values()].some((g) => g.awake),
      anchors: [...this.world.anchors],
      light: this.world.lightAt(this.room),
      weight: this.world.artifactWeight('archive-relic'),
      hearing: this.world.hearing('archive-spirit'),
      paused: this.paused,
    };
  }
  publish(): void {
    this.store.setState(this.snapshot());
  }
  setPaused(value: boolean): void {
    this.paused = value;
    this.runner.reset();
    this.publish();
  }
  advance(dt: number): void {
    if (!this.paused && !this.disposed) this.runner.advance(dt);
  }
  dispose(): void {
    this.director.dispose();
    this.world.dispose();
    this.runner.reset();
    this.disposed = true;
  }
}
