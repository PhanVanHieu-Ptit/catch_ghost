import type {
  AnomalyContext,
  AnomalyEvent,
  AnomalySnapshot,
  AnomalySource,
  AnomalyTuning,
  AnomalyWorld,
} from '@da-hanh/shared';
import { mapHash } from './map/seed.js';

export function anomalyBand(value: number): 0 | 1 | 2 | 3 | 4 {
  if (!Number.isFinite(value)) throw new Error('Invalid anomaly value');
  return value >= 100 ? 4 : value >= 75 ? 3 : value >= 50 ? 2 : value >= 25 ? 1 : 0;
}
/** Authority-only fixed-tick simulation. No wall clock, browser, transport or shared map RNG. */
export class AnomalyDirector {
  private readonly config: AnomalyTuning;
  private value: number;
  private time = 0;
  private ended = false;
  private disposed = false;
  private reason: AnomalySnapshot['reason'] = null;
  private trend: AnomalySnapshot['trend'] = 0;
  private budget: number;
  private randomState: number;
  private sequence = 0;
  private nextDecision: number;
  private nextEvent = 0;
  private readonly cooldowns = new Map<string, number>();
  private readonly sources = new Map<string, number>();
  private readonly events: AnomalyEvent[] = [];
  private readonly history: AnomalySnapshot['history'][number][] = [];
  get level(): number {
    return this.value;
  }
  get cycleEnded(): boolean {
    return this.ended;
  }
  constructor(
    readonly seed: string,
    config: AnomalyTuning,
    private readonly world: AnomalyWorld,
  ) {
    if (!seed.trim() || seed.length > 128) throw new Error('Invalid anomaly seed');
    this.config = JSON.parse(JSON.stringify(config)) as AnomalyTuning;
    this.value = config.initial;
    this.budget = config.director.budget;
    this.nextDecision = config.director.interval;
    this.randomState = parseInt(mapHash(`${seed}/anomaly/${config.version}/v1`), 16);
  }
  /** Call only after custody/seal/anchor/environment commit. Identity is an authority-owned instance ID. */
  signal(source: AnomalySource, identity: string, context: AnomalyContext): boolean {
    this.validateContext(context);
    if (this.ended || this.disposed || !identity.trim() || identity.length > 256) return false;
    const key = `${source}/${identity}`;
    if (this.sources.has(key)) return false;
    // Environment pulses may repeat, while pickup/wake/capture/anchor are once per instance.
    this.sources.set(
      key,
      source === 'environment' ? this.time + this.config.sourceCooldown : Infinity,
    );
    const delta = this.config.sourceDeltas[source];
    this.adjust(
      delta > 0 ? delta * this.config.difficulty[context.difficulty].gain : delta,
      source,
    );
    return true;
  }
  private validateContext(c: AnomalyContext): void {
    if (
      !this.config.difficulty[c.difficulty] ||
      !Number.isInteger(c.players) ||
      c.players < 1 ||
      c.players > 4 ||
      !Number.isFinite(c.progress) ||
      c.progress < 0 ||
      c.progress > 1
    )
      throw new Error('Invalid authoritative anomaly context');
  }
  private adjust(delta: number, reason: AnomalySnapshot['reason']): void {
    this.value = Math.min(100, Math.max(0, this.value + delta));
    if (reason !== 'exploration' || this.reason === null) this.reason = reason;
    this.trend = delta > 0 ? 1 : delta < 0 ? -1 : 0;
    if (this.value >= 100 && !this.ended) {
      this.ended = true;
      this.cleanupEvents();
      this.world.endCycle();
    }
  }
  step(dt: number, context: AnomalyContext, environmentPerSecond = 0): void {
    if (!Number.isFinite(dt) || dt <= 0 || dt > 1)
      throw new Error('Use a fixed timestep in (0, 1]');
    this.validateContext(context);
    if (
      !Number.isFinite(environmentPerSecond) ||
      environmentPerSecond < 0 ||
      environmentPerSecond > 100
    )
      throw new Error('Invalid authoritative environment exposure');
    if (this.disposed) return;
    // Pending safe restorations may finish even after the cycle ends.
    if (this.ended) {
      this.cleanupEvents();
      return;
    }
    this.time += dt;
    for (const [key, expires] of this.sources) if (expires <= this.time) this.sources.delete(key);
    this.adjust(
      (this.config.explorationPerSecond + environmentPerSecond) *
        this.config.difficulty[context.difficulty].gain *
        dt,
      environmentPerSecond > 0 ? 'environment' : 'exploration',
    );
    if (this.ended) return;
    const d = this.config.director;
    const pressure =
      this.config.difficulty[context.difficulty].pressure *
      (1 + (context.players - 1) * d.partyPressure + context.progress * d.progressPressure);
    this.budget = Math.min(d.budget, this.budget + d.refillPerSecond * pressure * dt);
    for (const event of [...this.events]) {
      if (event.phase === 'telegraph' && this.time + 1e-9 >= event.startsAt) {
        if (!this.world.safe(event.type, event.target) || !this.world.apply({ ...event })) {
          this.finish(event, 'cancelled');
          continue;
        }
        event.phase = 'active';
        this.record(event, 'applied');
        // Environment events are causes too; relief and safe beneficial openings do not add pressure.
        if (event.type !== 'secretOpen') this.signal('environment', event.id, context);
        if (this.ended) return;
      }
      if (event.phase !== 'telegraph' && this.time + 1e-9 >= event.endsAt) {
        event.phase = 'restoring';
        if (this.world.release({ ...event })) this.finish(event, 'finished');
      }
    }
    if (this.time + 1e-9 < this.nextDecision) return;
    this.nextDecision = this.time + d.interval;
    if (this.time + 1e-9 < this.nextEvent || this.events.length >= d.maxConcurrent) return;
    const eligible = this.config.events
      .filter(
        (e) =>
          this.value >= e.minValue &&
          context.progress >= e.minProgress &&
          this.budget + 1e-9 >= e.cost &&
          this.time + 1e-9 >= (this.cooldowns.get(e.type) ?? 0) &&
          !this.events.some((a) => a.type === e.type),
      )
      .map((definition) => ({
        definition,
        targets: [...new Set(this.world.targets(definition.type))]
          .sort()
          .filter(
            (target) =>
              !this.events.some((a) => a.target === target) &&
              this.world.safe(definition.type, target),
          ),
      }))
      .filter((e) => e.targets.length)
      .sort((a, b) =>
        a.definition.type < b.definition.type ? -1 : a.definition.type > b.definition.type ? 1 : 0,
      );
    if (!eligible.length) return;
    let draw = this.random() * eligible.reduce((sum, e) => sum + e.definition.weight, 0);
    const selected =
      eligible.find((e) => (draw -= e.definition.weight) < 0) ?? eligible[eligible.length - 1]!;
    const e = selected.definition;
    const event: AnomalyEvent = {
      id: `anomaly/${++this.sequence}`,
      type: e.type,
      target: selected.targets[Math.floor(this.random() * selected.targets.length)]!,
      phase: 'telegraph',
      startsAt: this.time + e.telegraph,
      endsAt: this.time + e.telegraph + e.duration,
    };
    this.events.push(event);
    this.budget = Math.max(0, this.budget - e.cost);
    // Pressure changes pacing, never bypasses costs, cooldowns or concurrency limits.
    this.nextEvent = this.time + d.globalCooldown / pressure;
    this.cooldowns.set(e.type, event.endsAt + e.cooldown);
    this.record(event, 'scheduled');
  }
  private random(): number {
    this.randomState = (this.randomState + 0x6d2b79f5) >>> 0;
    let t = Math.imul(this.randomState ^ (this.randomState >>> 15), 1 | this.randomState);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  private record(event: AnomalyEvent, result: AnomalySnapshot['history'][number]['result']): void {
    this.history.push({ id: event.id, type: event.type, at: this.time, result });
    if (this.history.length > 64) this.history.shift();
  }
  private finish(event: AnomalyEvent, result: 'cancelled' | 'finished'): void {
    this.events.splice(this.events.indexOf(event), 1);
    this.record(event, result);
  }
  private cleanupEvents(): void {
    for (const event of [...this.events]) {
      if (event.phase === 'telegraph') this.finish(event, 'cancelled');
      else if (this.world.release({ ...event })) this.finish(event, 'finished');
      else event.phase = 'restoring';
    }
  }
  snapshot(): AnomalySnapshot {
    return {
      seed: this.seed,
      configVersion: this.config.version,
      time: this.time,
      value: this.value,
      band: anomalyBand(this.value),
      ended: this.ended,
      reason: this.reason,
      trend: this.trend,
      budget: this.budget,
      randomState: this.randomState,
      sequence: this.sequence,
      events: this.events.map((e) => ({ ...e })),
      history: this.history.map((e) => ({ ...e })),
    };
  }
  dispose(): void {
    this.cleanupEvents();
    this.sources.clear();
    this.disposed = true;
  }
}
