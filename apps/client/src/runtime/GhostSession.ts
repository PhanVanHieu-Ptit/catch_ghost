import { createStore } from 'zustand/vanilla';
import { audit, auditEnabled } from '../performance/frame-observations.js';
import { ghostCatalog, defaultSimulationConfig, anomalyTuning } from '@da-hanh/content';
import {
  AnomalyDirector,
  FixedStepRunner,
  GhostRegistry,
  GhostSystem,
  ghostDistance,
} from '@da-hanh/game-core';
import type {
  GhostActor,
  GhostCaptureContext,
  GhostCaptureReason,
  GhostEffect,
  GhostEvent,
  GhostInstance,
  GhostStimulus,
  GhostWorld,
  MapPosition,
  NavigationGraph,
  AnomalySnapshot,
  AnomalyEvent,
  AnomalyContext,
} from '@da-hanh/shared';

export const ghostRegistry = new GhostRegistry(ghostCatalog);
export const ghostArenaGraph: NavigationGraph = {
  nodes: [
    { id: 'entry', roomId: 'left', position: { x: 0, z: 0 } },
    { id: 'west-door', roomId: 'left', position: { x: 0, z: 4 } },
    { id: 'portal', roomId: 'right', position: { x: 6, z: 4 } },
    { id: 'east-door', roomId: 'right', position: { x: 12, z: 4 } },
    { id: 'spirit', roomId: 'right', position: { x: 12, z: 0 } },
    { id: 'corner', roomId: 'right', position: { x: 15, z: -4 } },
  ],
  edges: [
    { from: 'entry', to: 'west-door', cost: 4 },
    { from: 'west-door', to: 'portal', cost: 6 },
    { from: 'portal', to: 'east-door', cost: 6 },
    { from: 'east-door', to: 'spirit', cost: 4 },
    { from: 'spirit', to: 'corner', cost: 5 },
  ],
};
export const ghostArenaWalls = [
  { x: 6, z: -3, width: 0.5, depth: 8 },
  { x: 6, z: 6, width: 0.5, depth: 2 },
];
function blocked(a: MapPosition, b: MapPosition, radius: number): boolean {
  if (
    [a, b].some(
      (p) => p.x - radius < -3 || p.x + radius > 18 || p.z - radius < -7 || p.z + radius > 7,
    )
  )
    return true;
  for (const w of ghostArenaWalls) {
    let low = 0,
      high = 1;
    for (const [axis, size] of [
      ['x', w.width],
      ['z', w.depth],
    ] as const) {
      const min = w[axis] - size / 2 - radius,
        max = w[axis] + size / 2 + radius,
        delta = b[axis] - a[axis];
      if (Math.abs(delta) < 1e-9) {
        if (a[axis] < min || a[axis] > max) {
          low = 2;
          break;
        }
      } else {
        const t1 = (min - a[axis]) / delta,
          t2 = (max - a[axis]) / delta;
        low = Math.max(low, Math.min(t1, t2));
        high = Math.min(high, Math.max(t1, t2));
      }
    }
    if (low <= high) return true;
  }
  return false;
}
export interface GhostLabSnapshot {
  ghosts: readonly GhostInstance[];
  events: readonly GhostEvent[];
  effects: readonly GhostEffect[];
  time: number;
  actor: MapPosition;
  health: number;
  battery: number;
  evidence: readonly string[];
  scanProgress: number;
  eligibility: GhostCaptureReason | null;
  light: number;
  anomaly: number;
  anomalyState: AnomalySnapshot;
  anchor: MapPosition | null;
  capsule: string | null;
  channeling: boolean;
  paused: boolean;
}
/** Solo authority adapter. Equipment, notebook, decoy interaction and environment are real local state. */
export class GhostSession implements GhostWorld {
  readonly system: GhostSystem;
  readonly store;
  readonly input = { x: 0, z: 0, scan: false };
  readonly actor = {
    id: 'investigator',
    position: { x: 0, z: 0 },
    roomId: 'left',
    active: true,
    protected: false,
    light: 1,
    carryingArtifact: false,
    resonance: false,
  };
  private readonly noises: GhostStimulus[] = [];
  readonly activeEffects = new Map<string, GhostEffect>();
  readonly notebook = new Set<string>();
  private reservation: string | null = null;
  private serial = 0;
  private lastNoise = 0;
  private lastInstability = 0;
  private nextFootstep = 0;
  private scanSeconds = 0;
  private decoyScanSeconds = 0;
  reflectionScanned = false;
  disguiseRevealed = false;
  lureExtinguished = false;
  environmentCalmed = false;
  anchor: MapPosition | null = null;
  capsule: string | null = null;
  health = 100;
  battery = 100;
  light = 1;
  readonly anomalyDirector: AnomalyDirector;
  private readonly anomalyLeases = new Map<string, AnomalyEvent>();
  get anomaly(): number {
    return this.anomalyDirector.level / 100;
  }
  private get anomalyContext(): AnomalyContext {
    return {
      difficulty: 'standard',
      players: 1,
      progress: this.capsule
        ? 1
        : Math.min(
            0.9,
            this.notebook.size / 6 +
              (this.anchor ? 0.25 : 0) +
              (this.ghost.state !== 'Dormant' ? 0.1 : 0),
          ),
    };
  }
  identifiedAs: string | null = null;
  recipe = 'rolling';
  frequency = 0.5;
  channeling = false;
  paused = false;
  private disposed = false;
  private publishSeconds = 0;
  private readonly runner: FixedStepRunner;
  constructor(readonly definitionId: string) {
    // This arena supports light, scanner and hearing effects; topology belongs to the graph lab.
    this.anomalyDirector = new AnomalyDirector(`ghost-lab/${definitionId}`, anomalyTuning, {
      targets: (type) =>
        type === 'ghostBehavior'
          ? this.ghost.state !== 'Dormant' && this.ghost.state !== 'Captured'
            ? [this.ghost.id]
            : []
          : ['powerOutage', 'deviceNoise', 'falseLight'].includes(type)
            ? ['left', 'right']
            : [],
      safe: (type, target) =>
        (type !== 'ghostBehavior' ||
          (target === this.ghost.id &&
            this.ghost.state !== 'Captured' &&
            this.ghost.state !== 'Dormant')) &&
        (!this.channeling || (type !== 'deviceNoise' && type !== 'ghostBehavior')),
      apply: (e) => {
        this.anomalyLeases.set(e.id, { ...e });
        return true;
      },
      release: (e) => {
        this.anomalyLeases.delete(e.id);
        return true;
      },
      endCycle: () => {
        this.actor.active = false;
        this.clearInput();
        this.stopCapture();
        this.publish();
      },
    });
    this.system = new GhostSystem(ghostRegistry, ghostArenaGraph, this);
    this.system.spawn('lab-spirit', definitionId, 'spirit');
    this.runner = new FixedStepRunner(defaultSimulationConfig, (dt) => this.step(dt));
    this.store = createStore<GhostLabSnapshot>(() => this.snapshot());
  }
  get ghost(): GhostInstance {
    return this.system.ghosts.get('lab-spirit')!;
  }
  actors(): readonly GhostActor[] {
    return [this.actor];
  }
  stimuli(): readonly GhostStimulus[] {
    return this.noises;
  }
  lineOfSight(a: MapPosition, b: MapPosition): boolean {
    return !blocked(a, b, 0);
  }
  segmentClear(a: MapPosition, b: MapPosition): boolean {
    return !blocked(a, b, 0.3);
  }
  portalHops(a: string, b: string): number | null {
    return a === b ? 0 : 1;
  }
  roomAt(p: MapPosition): string {
    return p.x < 6 ? 'left' : 'right';
  }
  lightAt(p: MapPosition): number {
    const darkness = [...this.activeEffects.values()].some(
      (e) => e.ability === 'darkness' && ghostDistance(e.position, p) < 5,
    );
    const timeShift =
      !this.environmentCalmed &&
      [...this.activeEffects.values()].some((e) => e.ability === 'timeShift');
    const outage = [...this.anomalyLeases.values()].some(
      (e) => e.type === 'powerOutage' && e.target === this.roomAt(p),
    );
    return (
      this.light *
      (darkness ? 0.5 : 1) *
      (timeShift ? 0.7 : 1) *
      (outage ? anomalyTuning.effects.outageLight : 1)
    );
  }
  captureContext(_g: GhostInstance, actorId: string): GhostCaptureContext | null {
    if (actorId !== this.actor.id) return null;
    return {
      actorId,
      active: this.actor.active,
      freeHands: !this.actor.carryingArtifact,
      battery: this.battery,
      position: this.actor.position,
      anchor: this.anchor,
      identifiedAs: this.identifiedAs,
      evidence: [...this.notebook],
      recipe: this.recipe,
      frequency: this.frequency,
      capsuleAvailable: !this.capsule,
      quietSeconds: this.system.time - this.lastNoise,
      reflectionScanned: this.reflectionScanned,
      disguiseRevealed: this.disguiseRevealed,
      lureExtinguished: this.lureExtinguished,
      light: this.lightAt(this.ghost.position),
      // Local counterplay remains possible at high team anomaly; capture itself supplies relief.
      stableSeconds: this.environmentCalmed ? this.system.time - this.lastInstability : 0,
    };
  }
  reserveCapture(id: string, actorId: string): boolean {
    if (actorId !== this.actor.id || this.reservation || this.capsule) return false;
    this.reservation = id;
    return true;
  }
  releaseCapture(id: string): void {
    if (this.reservation === id) this.reservation = null;
  }
  sealCapture(id: string, actorId: string): boolean {
    if (this.reservation !== id || this.capsule || actorId !== this.actor.id) return false;
    this.capsule = id;
    this.anomalyDirector.signal('ghostCaptured', id, this.anomalyContext);
    this.channeling = false;
    this.actor.resonance = false;
    return true;
  }
  effect(e: GhostEffect, active: boolean): void {
    if (active) {
      this.activeEffects.set(e.id, e);
      if (e.ability === 'bell') this.stimulus('noise', e.position, 10, false);
      if (e.ability === 'timeShift' && !this.environmentCalmed) {
        this.lastInstability = this.system.time;
        this.anomalyDirector.signal('environment', e.id, this.anomalyContext);
      }
    } else this.activeEffects.delete(e.id);
  }
  damage(actorId: string, amount: number): void {
    if (actorId !== this.actor.id) return;
    this.health = Math.max(0, this.health - amount);
    this.actor.active = this.health > 0;
    if (!this.actor.active) this.clearInput();
  }
  stimulus(
    kind: GhostStimulus['kind'],
    position = this.actor.position,
    radius = 14,
    owned = true,
  ): void {
    if (this.paused || !this.actor.active || this.ghost.state === 'Captured') return;
    this.noises.push({
      id: `lab/${++this.serial}`,
      kind,
      position: { ...position },
      roomId: this.roomAt(position),
      at: this.system.time,
      radius:
        radius *
        ([...this.anomalyLeases.values()].some((e) => e.type === 'ghostBehavior')
          ? anomalyTuning.effects.ghostHearing
          : 1),
      strength: 1,
      ...(kind === 'noise' && owned ? { ownerId: this.actor.id } : {}),
    });
    if (kind === 'noise') this.lastNoise = this.system.time;
    if (kind === 'anomaly') {
      this.anomalyDirector.signal('environment', 'lab-stimulus', this.anomalyContext);
      this.lastInstability = this.system.time;
      this.environmentCalmed = false;
    }
  }
  deployAnchor(): boolean {
    if (
      this.paused ||
      !this.actor.active ||
      !this.segmentClear(this.actor.position, this.actor.position) ||
      this.channeling
    )
      return false;
    this.anchor = { ...this.actor.position };
    this.anomalyDirector.signal('anchorActivated', 'lab-anchor', this.anomalyContext);
    return true;
  }
  extinguish(): boolean {
    for (const e of this.activeEffects.values())
      if (this.system.extinguishLure(e.id, this.actor.id)) {
        this.lureExtinguished = true;
        return true;
      }
    return false;
  }
  capture(): boolean {
    if (this.paused || this.anomalyDirector.cycleEnded) return false;
    this.channeling = this.system.startCapture(this.ghost.id, this.actor.id);
    this.actor.resonance = this.channeling;
    return this.channeling;
  }
  stopCapture(): void {
    this.system.stopCapture(this.ghost.id, this.actor.id);
    this.channeling = false;
    this.actor.resonance = false;
  }
  setMove(x: number, z: number): void {
    this.input.x = x;
    this.input.z = z;
  }
  setScanning(active: boolean): void {
    this.input.scan = active;
  }
  setLight(value: number): void {
    if (Number.isFinite(value) && value >= 0 && value <= 1) this.light = value;
  }
  stabilize(): void {
    if (!this.environmentCalmed) this.lastInstability = this.system.time;
    this.environmentCalmed = true;
  }
  configure(patch: Partial<Pick<GhostSession, 'identifiedAs' | 'recipe' | 'frequency'>>): void {
    Object.assign(this, patch);
  }
  clearInput(): void {
    this.input.x = 0;
    this.input.z = 0;
    this.input.scan = false;
  }
  setPaused(value: boolean): void {
    this.paused = value;
    this.clearInput();
    this.runner.reset();
    this.publish();
  }
  advance(seconds: number): void {
    if (!this.paused && !this.disposed) this.runner.advance(seconds);
  }
  private step(dt: number): void {
    if (this.anomalyDirector.cycleEnded) return;
    if (this.ghost.state !== 'Dormant')
      this.anomalyDirector.signal('ghostAwakened', this.ghost.id, this.anomalyContext);
    if (this.actor.active) {
      const length = Math.hypot(this.input.x, this.input.z),
        scale = (3.2 * dt) / Math.max(1, length);
      const next = {
        x: this.actor.position.x + this.input.x * scale,
        z: this.actor.position.z + this.input.z * scale,
      };
      if (this.segmentClear(this.actor.position, next)) this.actor.position = next;
      this.actor.roomId = this.roomAt(this.actor.position);
      this.actor.light = this.lightAt(this.actor.position);
      if (length > 0 && this.system.time >= this.nextFootstep) {
        this.stimulus('noise', this.actor.position, 4);
        this.nextFootstep = this.system.time + 0.7;
      }
      const visible =
        this.ghost.state !== 'Dormant' &&
        this.ghost.state !== 'Captured' &&
        ghostDistance(this.actor.position, this.ghost.position) <= 5 &&
        this.lineOfSight(this.actor.position, this.ghost.position);
      const interference = [...this.anomalyLeases.values()].some(
        (e) => e.type === 'deviceNoise' && e.target === this.actor.roomId,
      );
      this.scanSeconds = this.input.scan && visible && !interference ? this.scanSeconds + dt : 0;
      const reflection = [...this.activeEffects.values()].some(
        (e) =>
          e.ability === 'reflection' &&
          ghostDistance(this.actor.position, e.position) <= 5 &&
          this.lineOfSight(this.actor.position, e.position),
      );
      this.decoyScanSeconds = this.input.scan && reflection ? this.decoyScanSeconds + dt : 0;
      if (this.decoyScanSeconds >= 1) this.reflectionScanned = true;
      if (this.scanSeconds >= 2) {
        for (const e of ghostRegistry.require(this.definitionId).evidence)
          this.notebook.add(e.code);
        if ([...this.activeEffects.values()].some((e) => e.ability === 'disguise'))
          this.disguiseRevealed = true;
      }
      if (this.channeling) {
        this.battery = Math.max(0, this.battery - dt * 1.5);
      }
    }
    this.anomalyDirector.step(dt, this.anomalyContext);
    const aiStart = auditEnabled ? performance.now() : 0;
    this.system.step(dt);
    if (auditEnabled) audit.record('aiStepMs', performance.now() - aiStart);
    if (this.channeling && (this.reservation === null || !this.actor.active)) {
      this.channeling = false;
      this.actor.resonance = false;
    }
    while (
      this.noises.length &&
      this.system.time - this.noises[0]!.at > ghostCatalog.tuning.hearingMemory
    )
      this.noises.shift();
    this.publishSeconds += dt;
    if (this.publishSeconds >= 0.1) {
      this.publishSeconds = 0;
      this.publish();
    }
  }
  snapshot(): GhostLabSnapshot {
    return {
      ghosts: this.system.snapshot(),
      events: [...this.system.events],
      effects: [
        ...this.activeEffects.values(),
        ...[...this.anomalyLeases.values()]
          .filter((e) => e.type === 'falseLight')
          .map((e): GhostEffect => ({
            id: e.id,
            ghostId: this.ghost.id,
            ability: 'lureLight',
            decoy: true,
            position: e.target === 'left' ? { x: 2, z: -4 } : { x: 15, z: -4 },
            expiresAt: e.endsAt,
          })),
      ],
      time: this.system.time,
      actor: { ...this.actor.position },
      health: this.health,
      battery: this.battery,
      evidence: [...this.notebook],
      scanProgress: Math.min(1, this.scanSeconds / 2),
      eligibility: this.system.eligibility(this.ghost.id, this.actor.id),
      light: this.light,
      anomaly: this.anomaly,
      anomalyState: this.anomalyDirector.snapshot(),
      anchor: this.anchor ? { ...this.anchor } : null,
      capsule: this.capsule,
      channeling: this.channeling,
      paused: this.paused,
    };
  }
  publish(): void {
    this.store.setState(this.snapshot());
  }
  dispose(): void {
    if (this.disposed) return;
    this.stopCapture();
    this.system.dispose();
    this.anomalyDirector.dispose();
    this.noises.length = 0;
    this.activeEffects.clear();
    this.anomalyLeases.clear();
    this.clearInput();
    this.disposed = true;
  }
}
