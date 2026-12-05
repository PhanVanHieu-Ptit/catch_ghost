import {
  AppError,
  type ArtifactCatalog,
  type ArtifactDefinition,
  type ArtifactInstance,
  type ArtifactRarity,
  type Vector3,
} from '@da-hanh/shared';
import { mapHash } from '../map/seed.js';

export interface ArtifactRandomSource {
  next(): number;
}
/** Per-session/instance streams; no Math.random or wall clock in simulation. */
export class ArtifactRandom implements ArtifactRandomSource {
  private state: number;
  constructor(seed: string) {
    this.state = parseInt(mapHash(seed), 16);
  }
  next(): number {
    this.state = (this.state + 0x6d2b79f5) | 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
}
export function sample(random: ArtifactRandomSource): number {
  const value = random.next();
  if (!Number.isFinite(value) || value < 0 || value >= 1)
    throw new AppError('INVALID_ARTIFACT_RANDOM', 'Random must be in [0, 1)');
  return value;
}
export function frozenCopy<T>(value: T): T {
  const copy = JSON.parse(JSON.stringify(value)) as T;
  const freeze = (v: unknown) => {
    if (v && typeof v === 'object') {
      for (const child of Object.values(v)) freeze(child);
      Object.freeze(v);
    }
  };
  freeze(copy);
  return copy;
}
export class ArtifactRegistry {
  readonly catalog: ArtifactCatalog;
  private readonly definitions = new Map<string, ArtifactDefinition>();
  constructor(catalog: ArtifactCatalog) {
    this.catalog = frozenCopy(catalog);
    for (const definition of this.catalog.artifacts) {
      if (this.definitions.has(definition.id))
        throw new AppError('DUPLICATE_ARTIFACT', definition.id);
      this.definitions.set(definition.id, definition);
    }
  }
  require(id: string): ArtifactDefinition {
    const definition = this.definitions.get(id);
    if (!definition) throw new AppError('UNKNOWN_ARTIFACT', id);
    return definition;
  }
  all(): readonly ArtifactDefinition[] {
    return this.catalog.artifacts;
  }
  text(key: string, locale: 'vi' | 'en'): string {
    return this.catalog.strings[locale][key] ?? key;
  }
}
export class RaritySystem {
  constructor(private readonly registry: ArtifactRegistry) {}
  weight(rarity: ArtifactRarity): number {
    return this.registry.catalog.tuning.rarities[rarity].spawnWeight;
  }
  value(instance: ArtifactInstance): number {
    const d = this.registry.require(instance.definitionId),
      floor = this.registry.catalog.tuning.valueFloor;
    const integrity = Math.min(1, Math.max(0, instance.durability / d.durability));
    return Math.floor(
      d.value *
        this.registry.catalog.tuning.rarities[d.rarity].valueMultiplier *
        (floor + (1 - floor) * integrity),
    );
  }
}
export interface LootContext {
  readonly location: string;
  readonly area: string;
  readonly anomaly: number;
  readonly players: number;
  readonly maxSize: readonly [number, number, number];
  readonly maxWeight: number;
  readonly allowedIds?: readonly string[];
}
function weighted<T>(
  items: readonly T[],
  weight: (item: T) => number,
  random: ArtifactRandomSource,
): T | null {
  const enabled = items.filter((item) => weight(item) > 0);
  const total = enabled.reduce((sum, item) => sum + weight(item), 0);
  if (total <= 0) return null;
  let cursor = sample(random) * total;
  for (const item of enabled) {
    cursor -= weight(item);
    if (cursor < 0) return item;
  }
  return enabled.at(-1) ?? null;
}
export class LootTable {
  private readonly rarity: RaritySystem;
  constructor(private readonly registry: ArtifactRegistry) {
    this.rarity = new RaritySystem(registry);
  }
  roll(
    context: LootContext,
    counts: ReadonlyMap<string, number>,
    random: ArtifactRandomSource,
  ): ArtifactDefinition | null {
    if (
      !Number.isFinite(context.anomaly) ||
      !Number.isInteger(context.players) ||
      context.players < 1 ||
      context.players > 4 ||
      !Number.isFinite(context.maxWeight) ||
      context.maxWeight <= 0 ||
      context.maxSize.some((n) => !Number.isFinite(n) || n <= 0)
    )
      throw new AppError('INVALID_LOOT_CONTEXT', 'Invalid spawn context');
    const eligible = this.registry.all().filter((a) => {
      const r = a.spawnRules;
      return (
        (!context.allowedIds || context.allowedIds.includes(a.id)) &&
        r.locations.includes(context.location) &&
        (r.areas.includes('any') || r.areas.includes(context.area)) &&
        context.anomaly >= r.minAnomaly &&
        context.anomaly <= r.maxAnomaly &&
        context.players >= Math.max(r.minPlayers, a.interactionRules.carriers) &&
        (counts.get(a.id) ?? 0) < r.maxPerMission &&
        a.weight <= context.maxWeight &&
        a.size.every((n, i) => n <= context.maxSize[i]!) &&
        r.weight > 0
      );
    });
    const rarities = [...new Set(eligible.map((a) => a.rarity))];
    const rarity = weighted(rarities, (r) => this.rarity.weight(r), random);
    return rarity
      ? weighted(
          eligible.filter((a) => a.rarity === rarity),
          (a) => a.spawnRules.weight,
          random,
        )
      : null;
  }
}
export class ArtifactFactory {
  private readonly instances = new Map<string, ArtifactInstance>();
  private readonly spawnCounts = new Map<string, number>();
  constructor(
    readonly registry: ArtifactRegistry,
    readonly missionId: string,
  ) {
    if (!missionId.trim()) throw new AppError('INVALID_ARTIFACT_MISSION', 'Mission ID is required');
  }
  get counts(): ReadonlyMap<string, number> {
    return this.spawnCounts;
  }
  all(): readonly ArtifactInstance[] {
    return [...this.instances.values()];
  }
  get(id: string): ArtifactInstance | undefined {
    return this.instances.get(id);
  }
  create(definitionId: string, socketId: string, position: Vector3): ArtifactInstance {
    const d = this.registry.require(definitionId);
    if (!socketId.trim() || ![position.x, position.y, position.z].every(Number.isFinite))
      throw new AppError('INVALID_ARTIFACT_SPAWN', socketId);
    const id = `${this.missionId}:${socketId}`;
    if (this.instances.has(id)) throw new AppError('DUPLICATE_ARTIFACT_INSTANCE', id);
    if ((this.spawnCounts.get(d.id) ?? 0) >= d.spawnRules.maxPerMission)
      throw new AppError('ARTIFACT_SPAWN_CAP', d.id);
    const instance: ArtifactInstance = {
      id,
      definitionId,
      missionId: this.missionId,
      origin: Object.freeze({ ...position }),
      position: { ...position },
      durability: d.durability,
      weight: d.weight,
      custody: 'world',
      owners: [],
    };
    this.instances.set(id, instance);
    this.spawnCounts.set(d.id, (this.spawnCounts.get(d.id) ?? 0) + 1);
    return instance;
  }
  dispose(): void {
    this.instances.clear();
    this.spawnCounts.clear();
  }
}
