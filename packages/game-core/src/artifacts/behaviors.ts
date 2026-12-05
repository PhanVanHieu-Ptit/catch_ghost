import {
  AppError,
  type ArtifactBehavior,
  type ArtifactInstance,
  type Vector3,
} from '@da-hanh/shared';
import {
  type ArtifactFactory,
  ArtifactRandom,
  sample,
  type ArtifactRandomSource,
} from './registry.js';

export interface ArtifactEffect {
  readonly id: string;
  readonly instanceId: string;
  readonly definitionId: string;
  readonly behavior: ArtifactBehavior;
  readonly expiresAt: number;
  readonly points: readonly Vector3[];
}
/** Authority adapter must validate full-size clearance, support, path and reachable region.
 * A teleport never crosses a locked portal or enters extraction/spawn safety zones. */
export interface ArtifactBehaviorWorld {
  move(instance: ArtifactInstance, target: Vector3, teleport: boolean): boolean;
  weight(instance: ArtifactInstance, kilograms: number): void;
  effect(effect: ArtifactEffect, active: boolean): void;
}
interface BehaviorState {
  next: number;
  active: ArtifactEffect | null;
  random: ArtifactRandomSource;
}
const distance = (a: Vector3, b: Vector3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
/** No timers, renderer or AI dependency; effects are leased stimuli with explicit expiry. */
export class ArtifactBehaviorSystem {
  private readonly states = new Map<string, BehaviorState>();
  time = 0;
  constructor(
    readonly factory: ArtifactFactory,
    private readonly world: ArtifactBehaviorWorld,
    private readonly seed: string,
  ) {}
  private interval(b: ArtifactBehavior, random: ArtifactRandomSource): number {
    return b.interval[0] + sample(random) * (b.interval[1] - b.interval[0]);
  }
  private point(center: Vector3, radius: number, random: ArtifactRandomSource): Vector3 {
    const angle = sample(random) * Math.PI * 2,
      r = Math.sqrt(sample(random)) * radius;
    return { x: center.x + Math.cos(angle) * r, y: center.y, z: center.z + Math.sin(angle) * r };
  }
  private stop(state: BehaviorState, instance: ArtifactInstance): void {
    if (!state.active) return;
    if (state.active.behavior.type === 'weightShift') {
      instance.weight = this.factory.registry.require(instance.definitionId).weight;
      this.world.weight(instance, instance.weight);
    }
    this.world.effect(state.active, false);
    state.active = null;
  }
  step(seconds: number): void {
    if (
      !Number.isFinite(seconds) ||
      seconds <= 0 ||
      seconds > this.factory.registry.catalog.tuning.maxStepSeconds
    )
      throw new AppError('INVALID_ARTIFACT_STEP', 'Invalid fixed step');
    this.time += seconds;
    for (const instance of this.factory.all()) {
      const definition = this.factory.registry.require(instance.definitionId);
      for (const behavior of definition.behaviors) {
        const id = `${instance.id}/${behavior.type}`;
        let state = this.states.get(id);
        if (!state) {
          const random = new ArtifactRandom(`${this.seed}/${id}`);
          state = {
            next: this.time - seconds + this.interval(behavior, random),
            active: null,
            random,
          };
          this.states.set(id, state);
        }
        const allowed =
          instance.custody === 'world' || (instance.custody === 'carried' && behavior.whileCarried);
        if (state.active && !allowed) this.stop(state, instance);
        if (allowed && state.active?.behavior.type === 'selfMove') {
          const target = state.active.points[0];
          if (target) {
            const length = distance(instance.position, target),
              fraction = Math.min(
                1,
                behavior.type === 'selfMove'
                  ? (behavior.speed * seconds) / Math.max(length, 1e-9)
                  : 0,
              );
            const next = {
              x: instance.position.x + (target.x - instance.position.x) * fraction,
              y: instance.position.y,
              z: instance.position.z + (target.z - instance.position.z) * fraction,
            };
            if (this.world.move(instance, next, false)) Object.assign(instance.position, next);
          }
        }
        if (state.active && this.time + 1e-9 >= state.active.expiresAt) this.stop(state, instance);
        if (this.time + 1e-9 < state.next) continue;
        // Consume the schedule even when suppressed; dropping/withdrawing does not reset cooldown.
        state.next = Math.max(state.next, this.time) + this.interval(behavior, state.random);
        if (!allowed || state.active || sample(state.random) >= behavior.chance) continue;
        let points: Vector3[] = [];
        if (behavior.type === 'selfMove' || behavior.type === 'teleport') {
          if (instance.owners.length) continue;
          const radius = behavior.radius;
          const attempts = behavior.type === 'teleport' ? behavior.attempts : 1;
          let moved = false;
          for (let attempt = 0; attempt < attempts; attempt++) {
            const target = this.point(instance.position, radius, state.random);
            if (distance(instance.origin, target) > behavior.radius) continue;
            if (behavior.type === 'selfMove') {
              points = [target];
              moved = true;
              break;
            }
            if (this.world.move(instance, target, true)) {
              Object.assign(instance.position, target);
              moved = true;
              break;
            }
          }
          if (!moved) continue;
        } else if (behavior.type === 'weightShift') {
          instance.weight =
            definition.weight *
            (behavior.multiplier[0] +
              sample(state.random) * (behavior.multiplier[1] - behavior.multiplier[0]));
          this.world.weight(instance, instance.weight);
        } else if (behavior.type === 'illusion') {
          points = Array.from({ length: behavior.count }, () =>
            this.point(instance.position, behavior.radius, state.random),
          );
        }
        const effect: ArtifactEffect = {
          id,
          instanceId: instance.id,
          definitionId: instance.definitionId,
          behavior,
          expiresAt: this.time + behavior.duration,
          points,
        };
        state.active = effect;
        this.world.effect(effect, true);
      }
    }
  }
  effects(): readonly ArtifactEffect[] {
    return [...this.states.values()].flatMap((s) => (s.active ? [s.active] : []));
  }
  interferenceAt(position: Vector3): number {
    return Math.min(
      1,
      this.effects().reduce((sum, effect) => {
        const instance = this.factory.get(effect.instanceId),
          b = effect.behavior;
        return (
          sum +
          (instance &&
          b.type === 'interference' &&
          distance(instance.position, position) <= b.radius
            ? b.strength
            : 0)
        );
      }, 0),
    );
  }
  anomalyPerSecond(): number {
    return this.factory
      .all()
      .reduce(
        (sum, a) =>
          sum +
          (a.custody === 'world' || a.custody === 'carried'
            ? this.factory.registry.require(a.definitionId).anomalyContribution
            : 0),
        0,
      );
  }
  dispose(): void {
    for (const [id, state] of this.states) {
      const instance = this.factory.get(id.slice(0, id.lastIndexOf('/')));
      if (instance) this.stop(state, instance);
    }
    this.states.clear();
  }
}
