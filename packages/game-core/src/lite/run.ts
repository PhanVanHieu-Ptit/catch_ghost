import type {
  GhostCatalog,
  GhostState,
  GhostStimulus,
  GhostWorld,
  LiteConfig,
  LiteKit,
  LiteLoot,
  LiteOutcome,
  LitePhase,
  LiteResult,
  LiteWorld,
  Vector3,
} from '@da-hanh/shared';
import { GhostRegistry } from '../ghosts/registry.js';
import { GhostSystem } from '../ghosts/system.js';
import { createLiteLayout } from './layout.js';

export type LiteNotice =
  | 'ready'
  | 'bagFull'
  | 'overweight'
  | 'blocked'
  | 'seen'
  | 'collecting'
  | 'collected'
  | 'rattle'
  | 'door'
  | 'hidden'
  | 'exposed'
  | 'dropped'
  | 'lightOn'
  | 'lightOff'
  | 'batteryEmpty'
  | 'hit'
  | 'extractionStarted'
  | 'extractionCanceled'
  | 'confirmEarly';
export interface LiteFrame {
  readonly position: Vector3;
  readonly eyeY: number;
  readonly yaw: number;
  readonly crouched: boolean;
  readonly running: boolean;
  readonly footstep: boolean;
  readonly target: string | null;
}
export interface LitePrompt {
  readonly target: string;
  readonly action: 'pickup' | 'door' | 'hide' | 'leaveHide' | 'extract';
  readonly disabled: 'bagFull' | 'overweight' | 'seen' | null;
}
export interface LiteSnapshot {
  readonly phase: LitePhase;
  readonly health: number;
  readonly battery: number;
  readonly flashlight: boolean;
  readonly remaining: number;
  readonly value: number;
  readonly weight: number;
  readonly bag: readonly { id: string; definitionId: string; weight: number; value: number }[];
  readonly hidden: boolean;
  readonly hideRemaining: number;
  readonly extraction: number;
  readonly pickup: number;
  readonly earlyConfirmation: boolean;
  readonly prompt: LitePrompt | null;
  readonly notice: LiteNotice;
  readonly eventId: number;
  readonly enemy: GhostState;
  readonly result: LiteResult | null;
}
const distance = (a: Vector3, b: Vector3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const point = (p: readonly [number, number, number]): Vector3 => ({ x: p[0], y: p[1], z: p[2] });

/** Pure solo authority. All gameplay is fixed-tick; no DOM, renderer, timer, save or transport. */
export class LiteRun {
  readonly layout;
  readonly ghosts: GhostSystem;
  readonly doors = new Map<string, boolean>();
  readonly position: { x: number; y: number; z: number };
  phase: LitePhase = 'Preparing';
  health: number;
  battery = 100;
  flashlight = true;
  time = 0;
  hidden = false;
  earlyConfirmation = false;
  result: LiteResult | null = null;
  notice: LiteNotice = 'ready';
  eventId = 0;
  private frame: LiteFrame;
  private readonly noises: GhostStimulus[] = [];
  private readonly hitIds = new Set<string>();
  private serial = 0;
  private hideElapsed = 0;
  private extractionElapsed = 0;
  private extractionOrigin: Vector3 | null = null;
  private collecting: { id: string; elapsed: number; origin: Vector3 } | null = null;
  private lastDamage = -Infinity;
  private nextPulse: number;
  private disposed = false;
  constructor(
    readonly config: LiteConfig,
    readonly seed: string,
    readonly kit: LiteKit,
    readonly runId: string,
    private readonly world: LiteWorld,
    catalog: GhostCatalog,
  ) {
    if (!seed.trim() || seed.length > 64 || !runId || !config.kits[kit])
      throw new Error('Invalid Lite run identity');
    this.layout = createLiteLayout(config, seed);
    this.position = { ...point(config.map.player) };
    this.health = config.health;
    this.nextPulse = config.noise.pulseSeconds;
    this.frame = {
      position: this.position,
      eyeY: this.position.y + 0.6,
      yaw: 0,
      crouched: false,
      running: false,
      footstep: false,
      target: null,
    };
    const source = catalog.ghosts.find((g) => g.id === config.enemy.definitionId);
    if (!source) throw new Error('Unknown Lite enemy');
    const enemyCatalog: GhostCatalog = {
      ...catalog,
      ghosts: [
        {
          ...source,
          senses: {
            ...source.senses,
            visionRange: config.enemy.visionRange,
            hearingMultiplier: config.enemy.hearingMultiplier,
          },
          movement: { patrol: config.enemy.patrolSpeed, chase: config.enemy.chaseSpeed },
        },
      ],
      tuning: {
        ...catalog.tuning,
        spawnDistance: config.enemy.spawnDistance,
        spawnWarning: config.enemy.wakeSeconds,
        alertSeconds: config.enemy.alertSeconds,
        windupSeconds: config.enemy.windupSeconds,
        attackDamage: config.enemy.attackDamage,
        memorySeconds: config.enemy.memorySeconds,
      },
    };
    const ghostWorld: GhostWorld = {
      actors: () => [
        {
          id: 'player',
          position: this.position,
          roomId: 'archive',
          active: !this.disposed && this.phase !== 'Results',
          protected: this.hidden,
          light: this.light,
          carryingArtifact: this.bag.length > 0,
          resonance: false,
        },
      ],
      stimuli: () => this.noises,
      lineOfSight: (a, b) => world.lineOfSight({ ...a, y: 1.5 }, { ...b, y: this.frame.eyeY }),
      segmentClear: (a, b) => world.segmentClear(a, b),
      portalHops: () => 0,
      roomAt: () => 'archive',
      lightAt: () => 0.7,
      captureContext: () => null,
      reserveCapture: () => false,
      releaseCapture: () => {},
      sealCapture: () => false,
      effect: () => {}, // Bell effects are presentation; no topology or capture authority in Lite.
      damage: (_actor, amount, id) => this.damage(amount, id),
    };
    this.ghosts = new GhostSystem(new GhostRegistry(enemyCatalog), this.layout.graph, ghostWorld);
    for (const box of config.map.boxes.filter((b) => b.kind === 'door'))
      this.doors.set(box.id, box.id === this.layout.initiallyOpen);
  }
  get active(): boolean {
    return !this.disposed && ['Exploring', 'Extracting'].includes(this.phase);
  }
  get bag(): LiteLoot[] {
    return this.layout.loot.filter((i) => i.custody === 'bag');
  }
  get weight(): number {
    return this.bag.reduce((s, i) => s + i.weight, 0);
  }
  get value(): number {
    return this.bag.reduce((s, i) => s + i.value, 0);
  }
  get light(): number {
    return this.hidden
      ? 0
      : Math.max(
          this.flashlight && this.battery > 0 ? 1 : this.config.unlitVisibility,
          this.bag.some((i) => i.behavior === 'glow') ? this.config.glowVisibility : 0,
        );
  }
  private emit(notice: LiteNotice): void {
    this.notice = notice;
    this.eventId++;
  }
  start(): boolean {
    if (this.disposed || this.phase !== 'Preparing') return false;
    // Spawn while entry safety/LOS are still known. Failure prevents starting an enemy-free run.
    for (const socket of this.layout.ghostSockets)
      if (this.ghosts.spawn('lite-spirit', this.config.enemy.definitionId, socket)) break;
    if (!this.ghosts.ghosts.size) throw new Error('No safe Lite enemy spawn');
    this.ghosts.wake('lite-spirit');
    this.phase = 'Exploring';
    this.emit('ready');
    return true;
  }
  private eye(): Vector3 {
    return { ...this.position, y: this.frame.eyeY };
  }
  private reachable(position: Vector3): boolean {
    return (
      distance(this.eye(), position) <= this.config.reach &&
      this.world.lineOfSight(this.eye(), position)
    );
  }
  private atExit(): boolean {
    const exit = point(this.config.map.exit);
    return (
      !this.hidden &&
      Math.hypot(this.position.x - exit.x, this.position.z - exit.z) <=
        this.config.extractionRadius &&
      this.world.lineOfSight(this.eye(), { ...exit, y: this.frame.eyeY })
    );
  }
  private seen(): boolean {
    return [...this.ghosts.ghosts.values()].some((g) => {
      if (g.state === 'Dormant') return false;
      const dx = this.position.x - g.position.x,
        dz = this.position.z - g.position.z;
      const d = Math.hypot(dx, dz),
        definition = this.ghosts.registry.require(g.definitionId);
      const dot = d < 1e-9 ? 1 : (Math.sin(g.heading) * dx + Math.cos(g.heading) * dz) / d;
      const range =
        definition.senses.visionRange * (0.35 + 0.65 * Math.max(0, Math.min(1, this.light)));
      return (
        (d <= definition.senses.distanceRange ||
          (d <= range && dot >= Math.cos((definition.senses.fieldOfView * Math.PI) / 360))) &&
        this.world.lineOfSight({ ...g.position, y: 1.5 }, this.eye())
      );
    });
  }
  prompt(target = this.frame.target): LitePrompt | null {
    if (!this.active) return null;
    if (this.hidden) return { target: 'hide', action: 'leaveHide', disabled: null };
    if (this.atExit()) return { target: 'exit', action: 'extract', disabled: null };
    const item = this.layout.loot.find((i) => i.id === target && i.custody === 'world');
    if (item && this.reachable(item.position))
      return {
        target: item.id,
        action: 'pickup',
        disabled:
          this.bag.length >= this.config.kits[this.kit].slots
            ? 'bagFull'
            : this.weight + item.weight > this.config.kits[this.kit].maxWeight + 1e-9
              ? 'overweight'
              : null,
      };
    const hide = this.config.map.hiding.find((h) => h.id === target);
    if (hide && this.reachable(point(hide.position)))
      return { target: hide.id, action: 'hide', disabled: this.seen() ? 'seen' : null };
    const doorId = target?.startsWith('switch.') ? target.replace('switch.', 'door.') : target;
    const door = this.config.map.boxes.find((b) => b.kind === 'door' && b.id === doorId);
    if (
      door &&
      Math.hypot(this.position.x - door.position[0], this.position.z - door.position[2]) <=
        this.config.reach &&
      this.world.lineOfSight(
        this.eye(),
        { x: door.position[0], y: this.frame.eyeY, z: door.position[2] },
        door.id,
      )
    )
      return { target: door.id, action: 'door', disabled: null };
    return null;
  }
  interact(): void {
    if (!this.active) return;
    const p = this.prompt();
    if (!p) {
      this.emit('blocked');
      return;
    }
    if (p.disabled) {
      this.emit(p.disabled);
      return;
    }
    if (p.action === 'leaveHide') {
      this.leaveHide();
      return;
    }
    if (this.phase === 'Extracting') {
      this.cancelExtraction();
      return;
    }
    if (p.action === 'extract') {
      if (this.value < this.config.quota) {
        this.earlyConfirmation = true;
        this.emit('confirmEarly');
      } else this.beginExtraction();
    } else if (p.action === 'pickup') {
      this.collecting = { id: p.target, elapsed: 0, origin: { ...this.position } };
      this.emit('collecting');
    } else if (p.action === 'hide') {
      this.collecting = null;
      this.hidden = true;
      this.hideElapsed = 0;
      this.emit('hidden');
    } else if (p.action === 'door') {
      const open = !this.doors.get(p.target);
      if (this.world.door(p.target, open)) {
        this.doors.set(p.target, open);
        this.noise(this.config.noise.door);
        this.emit('door');
      } else this.emit('blocked');
    }
  }
  confirmEarly(accepted: boolean): void {
    if (!this.active || !this.earlyConfirmation) return;
    this.earlyConfirmation = false;
    if (accepted && this.atExit()) this.beginExtraction();
  }
  private beginExtraction(): void {
    this.collecting = null;
    this.earlyConfirmation = false;
    this.phase = 'Extracting';
    this.extractionElapsed = 0;
    this.extractionOrigin = { ...this.position };
    this.emit('extractionStarted');
  }
  private cancelExtraction(): void {
    if (this.phase !== 'Extracting') return;
    this.phase = 'Exploring';
    this.extractionElapsed = 0;
    this.extractionOrigin = null;
    this.emit('extractionCanceled');
  }
  private leaveHide(): void {
    this.hidden = false;
    this.hideElapsed = 0;
    this.noise(this.config.noise.walk);
    this.emit('exposed');
  }
  toggleLight(): void {
    if (!this.active || this.hidden) return;
    this.flashlight = !this.flashlight && this.battery > 0;
    this.emit(this.battery <= 0 ? 'batteryEmpty' : this.flashlight ? 'lightOn' : 'lightOff');
  }
  drop(id: string): boolean {
    if (!this.active || this.hidden || this.phase === 'Extracting') return false;
    const item = this.bag.find((i) => i.id === id);
    if (!item) return false;
    const position = {
      x: this.position.x - Math.sin(this.frame.yaw) * this.config.dropDistance,
      y: 0.55,
      z: this.position.z - Math.cos(this.frame.yaw) * this.config.dropDistance,
    };
    if (!this.world.placeLoot(item, position)) {
      this.emit('blocked');
      return false;
    }
    Object.assign(item.position, position);
    item.custody = 'world';
    this.collecting = null;
    this.noise(this.config.noise.drop);
    this.emit('dropped');
    return true;
  }
  private noise(radius: number): void {
    if (!this.active || this.hidden) return;
    this.noises.push({
      id: `noise.${++this.serial}`,
      kind: 'noise',
      position: { x: this.position.x, z: this.position.z },
      roomId: 'archive',
      at: this.ghosts.time,
      radius: radius * this.config.kits[this.kit].noiseMultiplier,
      strength: 1,
      ownerId: 'player',
    });
  }
  damage(amount: number, id: string): void {
    if (
      !this.active ||
      this.hidden ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      !id ||
      this.hitIds.has(id) ||
      this.time - this.lastDamage < this.config.damageGrace
    )
      return;
    this.hitIds.add(id);
    this.lastDamage = this.time;
    this.health = Math.max(0, this.health - amount);
    this.collecting = null;
    this.cancelExtraction();
    this.emit('hit');
    if (this.health === 0) this.finish('Dead');
  }
  step(dt: number, frame: LiteFrame): void {
    if (
      !Number.isFinite(dt) ||
      dt <= 0 ||
      dt > 0.1 ||
      ![frame.position.x, frame.position.y, frame.position.z, frame.eyeY, frame.yaw].every(
        Number.isFinite,
      )
    )
      throw new Error('Invalid Lite fixed step/pose');
    if (!this.active) return;
    this.frame = frame;
    Object.assign(this.position, frame.position);
    this.time += dt;
    if (this.time + 1e-9 >= this.config.deadlineSeconds) {
      this.finish('Timeout');
      return;
    }
    if (!this.atExit()) this.earlyConfirmation = false;
    if (this.hidden) {
      this.hideElapsed += dt;
      if (this.hideElapsed + 1e-9 >= this.config.hideSeconds) this.leaveHide();
    }
    if (this.flashlight && !this.hidden) {
      this.battery = Math.max(0, this.battery - this.config.batteryDrain * dt);
      if (this.battery === 0) {
        this.flashlight = false;
        this.emit('batteryEmpty');
      }
    }
    if (frame.footstep)
      this.noise(
        frame.crouched
          ? this.config.noise.crouch
          : frame.running
            ? this.config.noise.sprint
            : this.config.noise.walk,
      );
    if (this.time >= this.nextPulse) {
      this.nextPulse += this.config.noise.pulseSeconds;
      if (!this.hidden && this.bag.some((i) => i.behavior === 'rattle')) {
        this.noise(this.config.noise.door);
        this.emit('rattle');
      }
    }
    while (this.noises.length && this.ghosts.time - this.noises[0]!.at > this.config.noise.expiry)
      this.noises.shift();
    this.ghosts.step(dt); // Hazards precede pickup/extraction commits in the same tick.
    if (!this.active) return;
    if (this.collecting) {
      const p = this.prompt(),
        c = this.collecting;
      if (
        p?.action !== 'pickup' ||
        p.target !== c.id ||
        p.disabled ||
        distance(this.position, c.origin) > this.config.channelDrift ||
        this.hidden
      )
        this.collecting = null;
      else {
        c.elapsed += dt;
        if (c.elapsed + 1e-9 >= this.config.pickupSeconds) {
          const item = this.layout.loot.find((i) => i.id === c.id)!;
          item.custody = 'bag';
          this.world.removeLoot(item.id);
          this.collecting = null;
          this.noise(this.config.noise.pickup);
          this.emit('collected');
        }
      }
    }
    if (this.phase === 'Extracting') {
      if (
        !this.atExit() ||
        !this.extractionOrigin ||
        distance(this.position, this.extractionOrigin) > this.config.channelDrift
      )
        this.cancelExtraction();
      else {
        this.extractionElapsed += dt;
        if (this.extractionElapsed + 1e-9 >= this.config.extractionSeconds)
          this.finish(this.value >= this.config.quota ? 'Success' : 'Withdrawn');
      }
    }
  }
  abandon(): void {
    if (!this.disposed && this.phase !== 'Results') this.finish('Abandoned');
  }
  private finish(outcome: LiteOutcome): void {
    if (this.result) return;
    const extracted = outcome === 'Success' || outcome === 'Withdrawn';
    const items = extracted
      ? this.bag.map((i) =>
          Object.freeze({ id: i.id, definitionId: i.definitionId, value: i.value }),
        )
      : [];
    this.result = Object.freeze({
      runId: this.runId,
      version: this.config.version,
      seed: this.seed,
      kit: this.kit,
      outcome,
      elapsed: this.time,
      health: this.health,
      value: items.reduce((s, i) => s + i.value, 0),
      quota: this.config.quota,
      items: Object.freeze(items),
    });
    for (const item of this.layout.loot)
      item.custody = extracted && item.custody === 'bag' ? 'extracted' : 'lost';
    this.phase = 'Results';
    this.hidden = false;
    this.collecting = null;
    this.earlyConfirmation = false;
  }
  snapshot(): LiteSnapshot {
    return {
      phase: this.phase,
      health: this.health,
      battery: this.battery,
      flashlight: this.flashlight,
      remaining: Math.max(0, this.config.deadlineSeconds - this.time),
      value: this.result?.value ?? this.value,
      weight: this.weight,
      bag: this.bag.map(({ id, definitionId, weight, value }) => ({
        id,
        definitionId,
        weight,
        value,
      })),
      hidden: this.hidden,
      hideRemaining: Math.max(0, this.config.hideSeconds - this.hideElapsed),
      extraction: this.extractionElapsed / this.config.extractionSeconds,
      pickup: (this.collecting?.elapsed ?? 0) / this.config.pickupSeconds,
      earlyConfirmation: this.earlyConfirmation,
      prompt: this.prompt(),
      notice: this.notice,
      eventId: this.eventId,
      enemy: this.ghosts.ghosts.get('lite-spirit')?.state ?? 'Dormant',
      result: this.result,
    };
  }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.ghosts.dispose();
    this.noises.length = 0;
    this.hitIds.clear();
  }
}
