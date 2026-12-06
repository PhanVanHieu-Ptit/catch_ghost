import {
  AppError,
  type GhostCaptureReason,
  type GhostEffect,
  type GhostEvent,
  type GhostInstance,
  type GhostState,
  type GhostWorld,
  type GhostTuning,
  type MapPosition,
  type NavigationGraph,
} from '@da-hanh/shared';
import { captureEligibility } from './capture.js';
import { ghostDistance, NavigationSystem } from './navigation.js';
import { PerceptionSystem } from './perception.js';
import type { GhostRegistry } from './registry.js';
import { GhostSpawner } from './spawner.js';

const transitions: Readonly<Record<GhostState, readonly GhostState[]>> = {
  Dormant: ['Idle'],
  Idle: ['Patrol', 'Investigate', 'Alert', 'Interact', 'Weakened'],
  Patrol: ['Idle', 'Investigate', 'Alert', 'Interact', 'Retreat', 'Weakened'],
  Investigate: ['Idle', 'Alert', 'Interact', 'Retreat', 'Weakened'],
  Alert: ['Chase', 'Investigate', 'Idle', 'Weakened'],
  Chase: ['Investigate', 'Interact', 'Retreat', 'Weakened'],
  Interact: ['Retreat', 'Weakened'],
  Retreat: ['Idle', 'Investigate', 'Alert', 'Weakened'],
  Weakened: ['Capturable', 'Retreat'],
  Capturable: ['Weakened', 'Retreat', 'Captured'],
  Captured: [],
};
interface Runtime {
  wake: boolean;
  nextAbility: number;
  navFailedAt: number | null;
  patrolIndex: number;
  lockedTarget: string | null;
  lockedPosition: MapPosition | null;
  anchored: boolean;
}
interface Channel {
  actorId: string;
  invalidSeconds: number;
}
/** Utility scores select intent within FSM guards. States and telegraph timers remain explicit. */
export function ghostIntent(
  ghost: GhostInstance,
  abilityReady: boolean,
  utility: GhostTuning['utility'],
): 'target' | 'stimulus' | 'ability' | 'patrol' {
  const choices: { id: 'target' | 'stimulus' | 'ability' | 'patrol'; score: number }[] = [
    {
      id: 'target',
      score: ghost.perception.target?.visible ? utility.target + ghost.perception.target.score : 0,
    },
    {
      id: 'stimulus',
      score: ghost.perception.stimulus
        ? utility.stimulus + ghost.perception.stimulus.score
        : ghost.perception.target
          ? utility.stimulus
          : 0,
    },
    { id: 'ability', score: abilityReady ? utility.ability : 0 },
    { id: 'patrol', score: utility.patrol },
  ];
  choices.sort((a, b) => b.score - a.score);
  return choices[0]!.id;
}
/** Fixed-step domain. Renderer, physics and future server room supply the same authority port. */
export class GhostSystem {
  readonly ghosts = new Map<string, GhostInstance>();
  readonly effects = new Map<string, GhostEffect>();
  readonly events: GhostEvent[] = [];
  readonly perception: PerceptionSystem;
  readonly navigation: NavigationSystem;
  readonly spawner: GhostSpawner;
  private readonly runtimes = new Map<string, Runtime>();
  private readonly channels = new Map<string, Channel>();
  private serial = 0;
  private disposed = false;
  time = 0;
  constructor(
    readonly registry: GhostRegistry,
    readonly graph: NavigationGraph,
    readonly world: GhostWorld,
  ) {
    this.navigation = new NavigationSystem({
      graph,
      segmentClear: (a, b) => world.segmentClear(a, b),
    });
    this.perception = new PerceptionSystem(registry.catalog.tuning, world);
    this.spawner = new GhostSpawner(registry, graph, world);
  }
  spawn(id: string, definitionId: string, nodeId: string): GhostInstance | null {
    if (this.disposed) return null;
    const g = this.spawner.spawn(
      { id, definitionId, nodeId },
      [...this.ghosts.values()],
      this.time,
    );
    if (!g) return null;
    this.ghosts.set(id, g);
    this.runtimes.set(id, {
      wake: false,
      nextAbility: this.time + this.registry.catalog.tuning.spawnWarning,
      navFailedAt: null,
      patrolIndex: 0,
      lockedTarget: null,
      lockedPosition: null,
      anchored: false,
    });
    this.event(g, 'warning', 'spawn-warning');
    return g;
  }
  wake(id: string): boolean {
    const r = this.runtimes.get(id);
    if (!r || this.ghosts.get(id)?.state === 'Captured') return false;
    r.wake = true;
    return true;
  }
  private event(g: GhostInstance, type: GhostEvent['type'], reason: string): string {
    const id = `${g.id}/${++this.serial}`;
    this.events.push({
      id,
      ghostId: g.id,
      at: this.time,
      type,
      reason,
      state: g.state,
      cue: this.registry.require(g.definitionId).cue,
    });
    if (this.events.length > 128) this.events.shift();
    return id;
  }
  private transition(g: GhostInstance, state: GhostState, reason: string): void {
    if (g.state === state) return;
    if (!transitions[g.state].includes(state))
      throw new AppError('INVALID_GHOST_TRANSITION', `${g.state} → ${state}`);
    g.state = state;
    g.stateSince = this.time;
    g.reason = reason;
    g.path = [];
    this.event(g, 'transition', reason);
    if (state === 'Alert' || state === 'Interact')
      this.event(g, 'warning', state === 'Alert' ? 'alert' : 'windup');
    if (state === 'Interact') {
      const r = this.runtimes.get(g.id)!;
      r.lockedTarget = g.perception.target?.visible ? g.perception.target.id : null;
      r.lockedPosition = g.perception.target?.visible ? { ...g.perception.target.position } : null;
    }
  }
  eligibility(id: string, actorId: string): GhostCaptureReason | null {
    const g = this.ghosts.get(id);
    if (!g) return 'captured';
    const channel = this.channels.get(id);
    if (channel && channel.actorId !== actorId) return 'busy';
    const c = this.world.captureContext(g, actorId);
    if (c && c.actorId !== actorId) return 'actor';
    return captureEligibility(
      g,
      this.registry.require(g.definitionId),
      c,
      this.registry.catalog.tuning,
      this.world,
    );
  }
  startCapture(id: string, actorId: string): boolean {
    if (this.disposed || this.eligibility(id, actorId) !== null) return false;
    const current = this.channels.get(id);
    if (current) return current.actorId === actorId;
    if (!this.world.reserveCapture(id, actorId)) return false;
    this.channels.set(id, { actorId, invalidSeconds: 0 });
    return true;
  }
  stopCapture(id: string, actorId: string): void {
    if (this.channels.get(id)?.actorId !== actorId) return;
    this.world.releaseCapture(id, actorId);
    this.channels.delete(id);
  }
  private captureStep(g: GhostInstance, seconds: number): void {
    const channel = this.channels.get(g.id),
      t = this.registry.catalog.tuning;
    if (channel && this.eligibility(g.id, channel.actorId) === null) {
      channel.invalidSeconds = 0;
      g.coherence = Math.min(t.coherenceMax, g.coherence + t.captureGain * seconds);
      if (g.coherence >= t.weakenedAt && g.state !== 'Weakened' && g.state !== 'Capturable')
        this.transition(g, 'Weakened', 'resonance-weakened');
      if (g.coherence >= t.capturableAt && g.state === 'Weakened')
        this.transition(g, 'Capturable', 'capture-window');
      if (
        g.coherence >= t.coherenceMax &&
        g.state === 'Capturable' &&
        this.world.sealCapture(g.id, channel.actorId)
      ) {
        this.transition(g, 'Captured', 'capsule-commit');
        this.event(g, 'captured', 'capsule-commit');
        this.channels.delete(g.id);
        this.world.releaseCapture(g.id, channel.actorId);
        this.perception.forget(g.id);
        g.perception = { target: null, stimulus: null };
        for (const [id, e] of this.effects)
          if (e.ghostId === g.id) {
            this.world.effect(e, false);
            this.effects.delete(id);
          }
      }
    } else {
      if (channel) {
        channel.invalidSeconds += seconds;
        if (channel.invalidSeconds > t.captureGrace) this.stopCapture(g.id, channel.actorId);
      }
      // Grace preserves coherence but NEVER grants progress on an invalid tick.
      if (!channel || channel.invalidSeconds > t.captureGrace)
        g.coherence = Math.max(0, g.coherence - t.captureDecay * seconds);
      if (g.state === 'Capturable' && g.coherence < t.capturableAt)
        this.transition(g, 'Weakened', 'coherence-decay');
      if (g.state === 'Weakened' && g.coherence < t.weakenedAt)
        this.transition(g, 'Retreat', 'capture-interrupted');
    }
  }
  private plan(g: GhostInstance, destination: MapPosition): void {
    const r = this.runtimes.get(g.id)!;
    const goal = g.path[g.path.length - 1];
    if (goal && ghostDistance(goal, destination) < 0.2) return;
    const route = this.navigation.route(g.position, destination);
    if (route) {
      g.path = route;
      r.navFailedAt = null;
    } else {
      g.path = [];
      r.navFailedAt ??= this.time;
      if (this.time - r.navFailedAt >= this.registry.catalog.tuning.navTimeout) {
        g.perception = { target: null, stimulus: null };
        this.perception.forget(g.id);
        if (g.state === 'Chase') this.transition(g, 'Investigate', 'navigation-unreachable');
        else if (g.state === 'Investigate' || g.state === 'Patrol')
          this.transition(g, 'Idle', 'navigation-unreachable');
        r.navFailedAt = null;
      }
    }
  }
  private think(g: GhostInstance): void {
    const d = this.registry.require(g.definitionId),
      r = this.runtimes.get(g.id)!,
      t = this.registry.catalog.tuning;
    g.perception = this.perception.sample(g, d, this.time);
    g.thinkCount++;
    if (g.state === 'Dormant') {
      if (
        (r.wake || g.perception.target || g.perception.stimulus) &&
        this.time - g.stateSince >= t.spawnWarning
      )
        this.transition(g, 'Idle', 'awakened');
      return;
    }
    if (['Captured', 'Weakened', 'Capturable', 'Alert', 'Interact', 'Retreat'].includes(g.state))
      return;
    const intent = ghostIntent(g, this.time >= r.nextAbility, t.utility);
    if (intent === 'target' && g.state !== 'Chase') {
      this.transition(g, 'Alert', 'target-observed');
      return;
    }
    if (g.state === 'Chase') {
      const target = g.perception.target;
      if (!target) {
        this.transition(g, 'Investigate', 'target-memory-expired');
        return;
      }
      if (
        target.visible &&
        ghostDistance(g.position, target.position) <= t.attackRange &&
        this.time >= r.nextAbility
      )
        this.transition(g, 'Interact', 'target-in-range');
      else if (ghostDistance(g.position, target.position) < 0.15 && !target.visible)
        this.transition(g, 'Investigate', 'last-known-position');
      else this.plan(g, target.position);
      return;
    }
    if (intent === 'stimulus') {
      const point = g.perception.stimulus?.position ?? g.perception.target?.position;
      if (g.state !== 'Investigate') this.transition(g, 'Investigate', 'stimulus-utility');
      if (point) this.plan(g, point);
      return;
    }
    if (g.state === 'Investigate') {
      this.transition(g, 'Idle', 'investigation-expired');
      return;
    }
    if (intent === 'ability' && g.state !== 'Idle') {
      this.transition(g, 'Interact', 'species-ability');
      return;
    }
    if (g.state === 'Idle' && this.time - g.stateSince >= t.idleSeconds)
      this.transition(g, 'Patrol', 'patrol-ready');
    if (g.state === 'Patrol' && !g.path.length) {
      const nodes = this.graph.nodes;
      const next = nodes[r.patrolIndex++ % nodes.length];
      if (next) this.plan(g, next.position);
      if (!g.path.length) this.transition(g, 'Idle', 'patrol-arrived');
    }
  }
  extinguishLure(id: string, actorId: string): boolean {
    const e = this.effects.get(id),
      a = this.world.actors().find((actor) => actor.id === actorId);
    if (
      !e ||
      e.ability !== 'lureLight' ||
      !a?.active ||
      a.protected ||
      ghostDistance(a.position, e.position) > 2 ||
      !this.world.lineOfSight(a.position, e.position)
    )
      return false;
    this.world.effect(e, false);
    this.effects.delete(id);
    return true;
  }
  private timedState(g: GhostInstance): void {
    const t = this.registry.catalog.tuning,
      r = this.runtimes.get(g.id)!,
      d = this.registry.require(g.definitionId),
      age = this.time - g.stateSince;
    if (g.state === 'Alert' && age + 1e-9 >= t.alertSeconds) {
      if (g.perception.target?.visible) this.transition(g, 'Chase', 'warning-complete');
      else this.transition(g, 'Investigate', 'warning-target-lost');
    } else if (g.state === 'Interact' && age + 1e-9 >= t.windupSeconds) {
      const actor = this.world.actors().find((a) => a.id === r.lockedTarget);
      if (r.lockedTarget) {
        if (
          actor?.active &&
          !actor.protected &&
          r.lockedPosition &&
          ghostDistance(g.position, actor.position) <= t.attackRange &&
          ghostDistance(r.lockedPosition, actor.position) <= t.attackRange &&
          this.world.lineOfSight(g.position, actor.position)
        ) {
          const eventId = this.event(g, 'hit', 'windup-hit');
          this.world.damage(actor.id, t.attackDamage, eventId);
        } else this.event(g, 'miss', 'windup-invalidated');
      }
      const id = this.event(g, 'ability', d.ability);
      // Decoys are presentation only and never replace or relocate the real ghost.
      const point =
        this.graph.nodes.find(
          (n) =>
            ghostDistance(g.position, n.position) > 1 &&
            ghostDistance(g.position, n.position) <= 5 &&
            this.world.segmentClear(g.position, n.position),
        )?.position ?? g.position;
      const effect: GhostEffect = {
        id,
        ghostId: g.id,
        ability: d.ability,
        position: {
          ...(d.ability === 'reflection' || d.ability === 'lureLight' ? point : g.position),
        },
        expiresAt: this.time + d.effectSeconds,
        decoy: d.ability === 'reflection' || d.ability === 'disguise' || d.ability === 'lureLight',
      };
      this.effects.set(id, effect);
      this.world.effect(effect, true);
      r.nextAbility = this.time + d.abilityCooldown;
      this.transition(g, 'Retreat', 'ability-recovery');
      // Retreat to the authored origin only if reachable; movement never jumps.
      const route = this.navigation.route(g.position, g.origin);
      if (route) g.path = route;
    } else if (g.state === 'Retreat' && age + 1e-9 >= t.recoverSeconds)
      this.transition(g, 'Idle', 'recovered');
  }
  private interval(g: GhostInstance): number {
    const t = this.registry.catalog.tuning;
    if (
      this.channels.has(g.id) ||
      ['Alert', 'Chase', 'Interact', 'Weakened', 'Capturable'].includes(g.state)
    )
      return t.activeInterval;
    if (g.state === 'Dormant') return t.dormantInterval;
    const distance = Math.min(
      ...this.world
        .actors()
        .filter((a) => a.active)
        .map((a) => ghostDistance(g.position, a.position)),
    );
    return distance <= t.nearDistance
      ? t.nearInterval
      : distance <= t.farDistance
        ? t.farInterval
        : t.dormantInterval;
  }
  step(seconds: number): void {
    if (this.disposed) return;
    const t = this.registry.catalog.tuning;
    if (!Number.isFinite(seconds) || seconds <= 0 || seconds > t.maxStep)
      throw new AppError('INVALID_GHOST_STEP', 'Use a finite fixed step ≤ maxStep');
    this.time += seconds;
    for (const [id, e] of this.effects)
      if (this.time + 1e-9 >= e.expiresAt) {
        this.world.effect(e, false);
        this.effects.delete(id);
      }
    for (const g of this.ghosts.values()) {
      if (g.state === 'Captured') continue;
      const r = this.runtimes.get(g.id)!;
      // New leased stimuli wake distant thinkers. Their age is still checked by perception.
      const urgent = this.world
        .stimuli()
        .some(
          (e) =>
            e.at >= g.nextThink - g.updateInterval &&
            e.at <= this.time &&
            this.time - e.at <= seconds + 1e-9,
        );
      if (this.time + 1e-9 >= g.nextThink || urgent) {
        this.think(g);
        g.updateInterval = this.interval(g);
        g.nextThink = this.time + g.updateInterval;
      }
      const validChannel =
        this.channels.has(g.id) &&
        this.eligibility(g.id, this.channels.get(g.id)!.actorId) === null;
      // Releasing a validated anchor cancels stale windup; re-entry always needs a new warning.
      if (
        r.anchored &&
        !validChannel &&
        !['Captured', 'Weakened', 'Capturable', 'Dormant'].includes(g.state)
      ) {
        if (g.state === 'Alert') this.transition(g, 'Investigate', 'anchor-released');
        if (g.state === 'Idle') this.transition(g, 'Patrol', 'anchor-released');
        if (g.state !== 'Retreat') this.transition(g, 'Retreat', 'anchor-released');
        else g.stateSince = this.time;
      }
      r.anchored = validChannel;
      if (!validChannel) this.timedState(g);
      this.captureStep(g, seconds);
      if (
        !validChannel &&
        ['Patrol', 'Investigate', 'Chase', 'Retreat'].includes(g.state) &&
        g.path.length
      ) {
        const d = this.registry.require(g.definitionId);
        const darkBoost =
          d.ability === 'darkness'
            ? 1 +
              (1 - Math.max(0, Math.min(1, this.world.lightAt(g.position)))) * t.darknessSpeedBoost
            : 1;
        const speed = (g.state === 'Chase' ? d.movement.chase : d.movement.patrol) * darkBoost;
        const previous = g.position,
          move = this.navigation.move(previous, g.path, speed * seconds);
        if (ghostDistance(previous, move.position) > 1e-9)
          g.heading = Math.atan2(move.position.x - previous.x, move.position.z - previous.z);
        g.position = move.position;
        g.path = move.path;
        g.roomId = this.world.roomAt(g.position);
        if (move.blocked) r.navFailedAt ??= this.time;
      }
    }
  }
  /** Detached debug snapshot, published on a coarse UI clock rather than every render frame. */
  snapshot(): readonly GhostInstance[] {
    return [...this.ghosts.values()].map((g) => ({
      ...g,
      position: { ...g.position },
      origin: { ...g.origin },
      path: g.path.map((p) => ({ ...p })),
      perception: {
        target: g.perception.target
          ? {
              ...g.perception.target,
              position: { ...g.perception.target.position },
              senses: [...g.perception.target.senses],
            }
          : null,
        stimulus: g.perception.stimulus
          ? { ...g.perception.stimulus, position: { ...g.perception.stimulus.position } }
          : null,
      },
    }));
  }
  dispose(): void {
    if (this.disposed) return;
    for (const [id, c] of this.channels) this.world.releaseCapture(id, c.actorId);
    for (const effect of this.effects.values()) this.world.effect(effect, false);
    this.effects.clear();
    this.channels.clear();
    this.perception.dispose();
    this.spawner.dispose();
    this.runtimes.clear();
    this.ghosts.clear();
    this.events.length = 0;
    this.disposed = true;
  }
}
