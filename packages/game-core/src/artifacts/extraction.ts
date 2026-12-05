import { AppError, type ArtifactInstance, type Vector3 } from '@da-hanh/shared';
import { type ArtifactFactory, RaritySystem, frozenCopy } from './registry.js';

export interface ExtractedArtifact {
  readonly instanceId: string;
  readonly definitionId: string;
  readonly durability: number;
  readonly value: number;
}
export interface ArtifactManifest {
  readonly missionId: string;
  readonly contentVersion: string;
  readonly committedAt: number;
  readonly items: readonly ExtractedArtifact[];
  readonly totalValue: number;
  readonly quotaMet: boolean;
}
export interface ExtractionActor {
  readonly active: boolean;
  readonly boarded: boolean;
  readonly position: Vector3;
  readonly freeHands: boolean;
  readonly availableLoad: number;
}
/** These reads come from simulation/physics, never from a command's claimed coordinates. */
export interface ArtifactExtractionWorld {
  actor(id: string): ExtractionActor | null;
  canDeposit(actorId: string, instance: ArtifactInstance): boolean;
  canWithdraw(actorId: string, instance: ArtifactInstance): boolean;
  custody(instance: ArtifactInstance): void;
}
export interface ArtifactCodexSave {
  readonly schemaVersion: 1;
  readonly discoveries: readonly {
    readonly definitionId: string;
    readonly missions: readonly string[];
  }[];
  readonly settlements: readonly {
    readonly missionId: string;
    readonly items: readonly ExtractedArtifact[];
  }[];
}
export interface ArtifactCodexEntry {
  readonly definitionId: string;
  readonly discoveredMissions: number;
  readonly extractedCount: number;
  readonly extractedValue: number;
}
/** Local P0 knowledge, deliberately separate from credit or inventory persistence. */
export class ArtifactCodex {
  revision = 0;
  private readonly discoveries = new Map<string, Set<string>>();
  private readonly settlements = new Map<string, readonly ExtractedArtifact[]>();
  constructor(private readonly factoryRegistry: ArtifactFactory['registry']) {}
  discover(instance: ArtifactInstance): boolean {
    if (!this.factoryRegistry.require(instance.definitionId).interactionRules.inspect) return false;
    const missions = this.discoveries.get(instance.definitionId) ?? new Set<string>();
    const fresh = !missions.has(instance.missionId);
    missions.add(instance.missionId);
    this.discoveries.set(instance.definitionId, missions);
    if (fresh) this.revision++;
    return fresh;
  }
  /** Authority calls this only after its extraction transaction commits. */
  recordExtraction(manifest: ArtifactManifest): boolean {
    if (this.settlements.has(manifest.missionId)) return false;
    for (const item of manifest.items) this.factoryRegistry.require(item.definitionId);
    this.settlements.set(manifest.missionId, frozenCopy(manifest.items));
    for (const item of manifest.items) {
      const missions = this.discoveries.get(item.definitionId) ?? new Set<string>();
      missions.add(manifest.missionId);
      this.discoveries.set(item.definitionId, missions);
    }
    this.revision++;
    return true;
  }
  entries(): readonly ArtifactCodexEntry[] {
    return [...this.discoveries.entries()]
      .map(([definitionId, missions]) => {
        const items = [...this.settlements.values()]
          .flat()
          .filter((item) => item.definitionId === definitionId);
        return {
          definitionId,
          discoveredMissions: missions.size,
          extractedCount: items.length,
          extractedValue: items.reduce((sum, item) => sum + item.value, 0),
        };
      })
      .sort((a, b) => a.definitionId.localeCompare(b.definitionId));
  }
  save(): ArtifactCodexSave {
    return {
      schemaVersion: 1,
      discoveries: [...this.discoveries].map(([definitionId, missions]) => ({
        definitionId,
        missions: [...missions],
      })),
      settlements: [...this.settlements].map(([missionId, items]) => ({
        missionId,
        items: items.map((item) => ({ ...item })),
      })),
    };
  }
  /** Transactional restore: reject malformed/unknown content without partially applying it. */
  restore(input: unknown): void {
    const bad = (): never => {
      throw new AppError('INVALID_ARTIFACT_CODEX_SAVE', 'Invalid codex save');
    };
    const object = (v: unknown): Record<string, unknown> =>
      v !== null && typeof v === 'object' && !Array.isArray(v)
        ? (v as Record<string, unknown>)
        : bad();
    const string = (v: unknown): string =>
      typeof v === 'string' && v.trim().length > 0 ? v : bad();
    const array = (v: unknown): unknown[] => (Array.isArray(v) ? v : bad());
    const data = object(input);
    if (data.schemaVersion !== 1) bad();
    const discoveries = new Map<string, Set<string>>(),
      settlements = new Map<string, readonly ExtractedArtifact[]>(),
      instanceIds = new Set<string>();
    for (const row of array(data.discoveries)) {
      const entry = object(row),
        definitionId = string(entry.definitionId);
      this.factoryRegistry.require(definitionId);
      if (discoveries.has(definitionId)) bad();
      const list = array(entry.missions).map(string),
        missions = new Set(list);
      if (!missions.size || missions.size !== list.length) bad();
      discoveries.set(definitionId, missions);
    }
    for (const row of array(data.settlements)) {
      const entry = object(row),
        missionId = string(entry.missionId);
      if (settlements.has(missionId)) bad();
      const items = array(entry.items).map((raw): ExtractedArtifact => {
        const item = object(raw),
          definitionId = string(item.definitionId),
          instanceId = string(item.instanceId);
        const d = this.factoryRegistry.require(definitionId);
        if (
          instanceIds.has(instanceId) ||
          typeof item.value !== 'number' ||
          !Number.isSafeInteger(item.value) ||
          item.value < 0 ||
          typeof item.durability !== 'number' ||
          !Number.isFinite(item.durability) ||
          item.durability < 0 ||
          item.durability > d.durability ||
          !discoveries.get(definitionId)?.has(missionId)
        )
          return bad();
        instanceIds.add(instanceId);
        return { instanceId, definitionId, durability: item.durability, value: item.value };
      });
      settlements.set(missionId, frozenCopy(items));
    }
    this.discoveries.clear();
    this.settlements.clear();
    for (const [id, missions] of discoveries) this.discoveries.set(id, missions);
    for (const [id, items] of settlements) this.settlements.set(id, items);
    this.revision++;
  }
}
/** Artifact-only extraction authority. Mission capture/quest success is a separate system. */
export class ArtifactExtractionSystem {
  private readonly deposits = new Map<string, { actorId: string; elapsed: number }>();
  private revision = 0;
  private launch: { operator: string; elapsed: number; revision: number } | null = null;
  private manifest: ArtifactManifest | null = null;
  private terminal: 'open' | 'extracted' | 'lost' = 'open';
  private time = 0;
  private readonly rarity: RaritySystem;
  constructor(
    readonly factory: ArtifactFactory,
    private readonly world: ArtifactExtractionWorld,
    private readonly codex: ArtifactCodex,
  ) {
    this.rarity = new RaritySystem(factory.registry);
  }
  get state(): 'open' | 'extracted' | 'lost' {
    return this.terminal;
  }
  get committed(): ArtifactManifest | null {
    return this.manifest;
  }
  get countdown(): number | null {
    return this.launch
      ? Math.max(
          0,
          this.factory.registry.catalog.tuning.extraction.launchSeconds - this.launch.elapsed,
        )
      : null;
  }
  get escrowValue(): number {
    return this.factory
      .all()
      .filter((a) => a.custody === 'escrow' && this.eligible(a))
      .reduce((sum, a) => sum + this.rarity.value(a), 0);
  }
  get quotaMet(): boolean {
    return this.escrowValue >= this.factory.registry.catalog.tuning.extraction.quota;
  }
  private validActor(actorId: string): boolean {
    const a = this.world.actor(actorId);
    return Boolean(a?.active && a.boarded);
  }
  private eligible(instance: ArtifactInstance): boolean {
    const d = this.factory.registry.require(instance.definitionId);
    return (
      Number.isFinite(instance.durability) &&
      instance.durability >= d.interactionRules.minimumExtractDurability &&
      instance.durability <= d.durability
    );
  }
  beginDeposit(actorId: string, id: string): boolean {
    const item = this.factory.get(id),
      d = item && this.factory.registry.require(item.definitionId);
    if (
      this.terminal !== 'open' ||
      !item ||
      !d ||
      this.deposits.has(id) ||
      !this.validActor(actorId) ||
      !this.eligible(item) ||
      item.custody !== 'carried' ||
      item.owners.length !== d.interactionRules.carriers ||
      !item.owners.includes(actorId) ||
      item.owners.some((owner) => !this.validActor(owner)) ||
      !this.world.canDeposit(actorId, item)
    )
      return false;
    this.deposits.set(id, { actorId, elapsed: 0 });
    return true;
  }
  withdraw(actorId: string, id: string): boolean {
    const item = this.factory.get(id),
      actor = this.world.actor(actorId);
    if (
      this.terminal !== 'open' ||
      !item ||
      item.custody !== 'escrow' ||
      !actor?.active ||
      !actor.boarded ||
      !actor.freeHands ||
      actor.availableLoad < item.weight ||
      !this.world.canWithdraw(actorId, item)
    )
      return false;
    // Withdrawal returns cargo to a safe world socket; pair pickup keeps its normal constraints.
    item.custody = 'world';
    item.owners = [];
    this.world.custody(item);
    if (item.custody !== 'world') return false;
    this.revision++;
    return true;
  }
  beginLaunch(actorId: string, confirmEarly = false): boolean {
    if (this.terminal !== 'open' || this.launch || !this.validActor(actorId)) return false;
    if (!this.quotaMet && !confirmEarly) return false;
    this.launch = { operator: actorId, elapsed: 0, revision: this.revision };
    return true;
  }
  cancelLaunch(actorId: string): boolean {
    if (!this.launch || !this.validActor(actorId)) return false;
    this.launch = null;
    return true;
  }
  step(seconds: number, wiped = false): void {
    if (
      !Number.isFinite(seconds) ||
      seconds <= 0 ||
      seconds > this.factory.registry.catalog.tuning.maxStepSeconds
    )
      throw new AppError('INVALID_EXTRACTION_STEP', 'Invalid fixed step');
    if (this.terminal !== 'open') return;
    this.time += seconds;
    for (const [id, deposit] of this.deposits) {
      const item = this.factory.get(id),
        d = item && this.factory.registry.require(item.definitionId);
      if (
        !item ||
        !d ||
        !this.validActor(deposit.actorId) ||
        !this.eligible(item) ||
        item.custody !== 'carried' ||
        !item.owners.includes(deposit.actorId) ||
        item.owners.length !== d.interactionRules.carriers ||
        item.owners.some((owner) => !this.validActor(owner)) ||
        !this.world.canDeposit(deposit.actorId, item)
      ) {
        this.deposits.delete(id);
        continue;
      }
      deposit.elapsed += seconds;
      if (deposit.elapsed + 1e-9 >= d.interactionRules.depositSeconds) {
        item.custody = 'escrow';
        item.owners = [];
        this.deposits.delete(id);
        this.world.custody(item);
        this.revision++;
      }
    }
    const tuning = this.factory.registry.catalog.tuning.extraction;
    if (
      this.launch &&
      (!this.validActor(this.launch.operator) || this.launch.revision !== this.revision)
    )
      this.launch = null;
    if (this.launch) this.launch.elapsed += seconds;
    // Damage/wipe is supplied after the authority's hazard phase, before any commit.
    if (
      !wiped &&
      this.launch &&
      this.launch.elapsed + 1e-9 >= tuning.launchSeconds &&
      this.time <= tuning.deadlineSeconds + 1e-9
    ) {
      const items = this.factory
        .all()
        .filter((a) => a.custody === 'escrow' && this.eligible(a))
        .map((a) => ({
          instanceId: a.id,
          definitionId: a.definitionId,
          durability: a.durability,
          value: this.rarity.value(a),
        }));
      const totalValue = items.reduce((sum, item) => sum + item.value, 0);
      this.manifest = frozenCopy({
        missionId: this.factory.missionId,
        contentVersion: this.factory.registry.catalog.contentVersion,
        committedAt: this.time,
        items,
        totalValue,
        quotaMet: totalValue >= tuning.quota,
      });
      this.terminal = 'extracted';
      this.launch = null;
      this.deposits.clear();
      for (const item of this.factory.all()) {
        item.custody = items.some((i) => i.instanceId === item.id) ? 'extracted' : 'lost';
        item.owners = [];
        this.world.custody(item);
      }
      this.codex.recordExtraction(this.manifest);
    } else if (wiped || this.time + 1e-9 >= tuning.deadlineSeconds) this.fail();
  }
  fail(): void {
    if (this.terminal !== 'open') return;
    this.terminal = 'lost';
    this.launch = null;
    this.deposits.clear();
    for (const item of this.factory.all()) {
      item.custody = 'lost';
      item.owners = [];
      this.world.custody(item);
    }
  }
}
