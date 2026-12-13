import {
  AppError,
  type CooperativeTuning,
  type CharacterRoleId,
  type CaptureWorld,
  type GameModeDefinition,
  type MissionAction,
  type MissionActor,
  type MissionCargo,
  type MissionCatalog,
  type MissionCommand,
  type MissionDefinition,
  type MissionDependencies,
  type MissionError,
  type MissionManifest,
  type MissionPhase,
  type MissionReceipt,
  type MissionReward,
  type MissionSnapshot,
  type ObjectiveMetric,
  type ObjectiveProgress,
} from '@da-hanh/shared';
import { type CharacterAuthority, characterReduction } from './characters.js';
import { CaptureSession } from './resonance.js';
import { gameModeHazardSeconds } from './story.js';
import { MemoryMissionSettlement, type MissionSettlementStore } from './mission-settlement.js';

interface Channel {
  type: 'move' | 'deposit' | 'task' | 'revive' | 'launch';
  target: string;
  elapsed: number;
  duration: number;
  revision: number;
  teamSupported?: boolean;
}
interface Fact {
  metric: ObjectiveMetric;
  key: string;
  at: number;
  participants: string[];
}
const epsilon = 1e-8;
function copy<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
function freeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    Object.freeze(value);
    for (const v of Object.values(value)) freeze(v);
  }
  return value;
}
/** Fixed-step authority. Commands are intents; item values, task facts, custody and positions belong here. */
export class MissionSystem {
  private readonly catalog: MissionCatalog;
  private readonly gameMode: GameModeDefinition | undefined;
  private deadline(): number {
    return this.gameMode?.gameplay.deadlineSeconds === null
      ? Infinity
      : this.catalog.rules.deadlineSeconds;
  }
  private waves(): number {
    return this.gameMode?.gameplay.waveSeconds
      ? Math.floor((this.time + epsilon) / this.gameMode.gameplay.waveSeconds)
      : 0;
  }
  private completedWaves(): number {
    return this.gameMode?.id === 'endless'
      ? new Set(
          this.facts
            .filter(
              (f) =>
                f.metric === 'stabilization' && Number(f.key.split('/wave/')[1]) < this.waves(),
            )
            .map((f) => f.key.split('/wave/')[1]),
        ).size
      : 0;
  }
  private modeState() {
    return this.gameMode
      ? { gameMode: { definition: this.gameMode, waves: this.completedWaves() } }
      : {};
  }
  private definition: MissionDefinition;
  private difficulty: MissionSnapshot['difficulty'] = 'standard';
  private phase: MissionPhase = 'Created';
  private time = 0;
  private sessionTime = 0;
  private loadingAt = 0;
  private revision = 0;
  private disposed = false;
  private readonly actors = new Map<string, MissionActor>();
  private readonly cargo: MissionCargo[];
  private readonly channels = new Map<string, Channel>();
  private readonly facts: Fact[] = [];
  private readonly visited = new Map<string, Set<string>>();
  private readonly discoveries = new Map<string, Set<string>>();
  private readonly last = new Map<string, { command: string; receipt: MissionReceipt }>();
  private launch: { operator: string; elapsed: number; duration: number; revision: number } | null =
    null;
  private manifest: MissionManifest | null = null;
  private rewards: readonly MissionReward[] = [];
  private reserved: string | null = null;
  private readonly capture: CaptureSession;
  private teamFocus: { actor: string; until: number; bonus: number } | null = null;
  private spatialCapture: { inRange(actor: string): boolean; anomaly(): number } | null = null;

  /** Authority adapter only; never exposed as a network command. */
  setSpatialCapture(adapter: { inRange(actor: string): boolean; anomaly(): number }): void {
    this.spatialCapture = adapter;
  }

  constructor(
    readonly id: string,
    catalog: MissionCatalog,
    dependencies: MissionDependencies,
    private readonly settlement: MissionSettlementStore = new MemoryMissionSettlement(),
    private readonly characters?: CharacterAuthority,
  ) {
    this.catalog = freeze(copy(catalog));
    this.gameMode = dependencies.gameMode ? freeze(copy(dependencies.gameMode)) : undefined;
    this.definition = (
      dependencies.definitionId
        ? this.catalog.missions.find((m) => m.id === dependencies.definitionId)
        : this.catalog.missions[0]
    )!;
    if (!id || !this.definition || !this.catalog.nodes.some((n) => n.id === catalog.extractionNode))
      throw new AppError('INVALID_MISSION', 'Invalid mission content');
    this.cargo = this.catalog.artifacts.map((a) => ({
      ...a,
      kind: 'artifact',
      speciesId: null,
      custody: 'world',
      owner: null,
      deliveredAt: null,
      contributors: [],
    }));
    const world: CaptureWorld = {
      supportBonus: () => {
        const f = this.teamFocus;
        return f &&
          f.until > this.time &&
          world.facts(f.actor)?.active &&
          world.facts(f.actor)?.connected &&
          world.facts(f.actor)?.inRange &&
          world.facts(f.actor)?.freeHands &&
          (world.facts(f.actor)?.battery ?? 0) > 0
          ? f.bonus
          : 0;
      },
      facts: (actorId) => {
        const a = this.actors.get(actorId);
        return a
          ? {
              connected: a.connected,
              active: a.status === 'Active' && this.phase === 'Exploring',
              freeHands: !this.carried(actorId),
              battery: a.battery,
              inRange:
                (this.spatialCapture?.inRange(actorId) ?? a.nodeId === this.catalog.ghostNode) &&
                !this.channels.has(actorId),
              lineOfSight:
                this.spatialCapture?.inRange(actorId) ?? a.nodeId === this.catalog.ghostNode,
            }
          : null;
      },
      environment: () => ({
        anomaly: this.spatialCapture?.anomaly() ?? 0,
        rarity: 'Common',
        equipment: 'baseline',
        spiritState: 'weakened',
      }),
      reserve: (_ghost, actorId) => {
        if (
          this.reserved ||
          this.cargo.some((c) => c.kind === 'spirit') ||
          !world.facts(actorId)?.active ||
          !world.facts(actorId)?.inRange ||
          !world.facts(actorId)?.freeHands
        )
          return false;
        this.reserved = actorId;
        return true;
      },
      release: () => {
        this.reserved = null;
      },
      seal: (_ghost, actorId, sealedId) => {
        const a = this.actors.get(actorId),
          f = world.facts(actorId);
        if (
          !a ||
          this.reserved !== actorId ||
          !f?.active ||
          !f.connected ||
          !f.inRange ||
          !f.freeHands ||
          f.battery <= 0 ||
          this.cargo.some((c) => c.kind === 'spirit')
        )
          return false;
        this.cargo.push({
          id: sealedId,
          kind: 'spirit',
          speciesId: dependencies.ghost.id,
          value: 0,
          special: false,
          nodeId: a.nodeId,
          custody: 'carried',
          owner: actorId,
          deliveredAt: null,
          contributors: [actorId],
        });
        this.revision++;
        return true;
      },
      drain: (actorId, dt) => {
        const a = this.actors.get(actorId);
        if (a)
          a.battery = Math.max(0, a.battery - dt * 0.2 * (1 - this.reduction(actorId, 'drain')));
      },
    };
    this.capture = new CaptureSession(
      `${id}/capture`,
      `${id}/ghost`,
      copy(dependencies.ghost),
      copy(dependencies.capture),
      world,
      true,
    );
  }
  addActor(id: string): boolean {
    if (
      this.disposed ||
      !id ||
      this.actors.has(id) ||
      this.actors.size >= 4 ||
      !['Created', 'Preparing'].includes(this.phase)
    )
      return false;
    this.actors.set(id, {
      id,
      nodeId: this.catalog.extractionNode,
      status: 'Active',
      connected: true,
      disconnectedAt: null,
      loaded: false,
      ready: false,
      tokens: 1,
      downedAt: null,
      exposure: 0,
      battery: 100,
    });
    if (this.characters) {
      const p = this.characters.player(id);
      const actor = this.actors.get(id)!;
      actor.character = {
        roleId: p.snapshot().selectedRole,
        activeUntil: 0,
        readyAt: 0,
        trail: [],
      };
      actor.battery = p.role().stats.batteryCapacity;
    }
    this.visited.set(id, new Set([this.catalog.extractionNode]));
    this.discoveries.set(id, new Set());
    this.capture.join(id);
    this.resetReady();
    this.revision++;
    return true;
  }
  private resetReady(): void {
    for (const a of this.actors.values()) a.ready = false;
  }
  private carried(id: string): MissionCargo | undefined {
    return this.cargo.find(
      (c) => c.custody === 'carried' && (c.owner === id || c.partnerId === id),
    );
  }
  private playable(): boolean {
    return this.phase === 'Exploring' || this.phase === 'Extraction';
  }
  private active(id: string): MissionActor | null {
    const a = this.actors.get(id);
    return a?.connected && a.status === 'Active' ? a : null;
  }
  private drop(id: string): void {
    const c = this.carried(id),
      a = this.actors.get(id);
    if (c && a) {
      if (c.owner) this.channels.delete(c.owner);
      c.custody = 'world';
      c.owner = null;
      c.nodeId = a.nodeId;
      if (c.partnerId) this.channels.delete(c.partnerId);
      c.partnerId = null;
      c.carryOffered = false;
    }
    this.channels.delete(id);
    if (this.launch?.operator === id) {
      this.launch = null;
      if (this.phase === 'Extraction') this.phase = 'Exploring';
    }
  }
  disconnect(id: string): void {
    const a = this.actors.get(id);
    if (!a || !a.connected || this.disposed || this.manifest) return;
    a.connected = false;
    if (a.character) {
      a.character.activeUntil = 0;
      a.character.trail = [];
    }
    a.disconnectedAt = this.sessionTime;
    this.drop(id);
    this.capture.leave(id);
    if (['Created', 'Preparing'].includes(this.phase)) this.resetReady();
    this.revision++;
  }
  reconnect(id: string): boolean {
    const a = this.actors.get(id);
    if (!a || a.status === 'Abandoned' || a.connected || this.disposed) return false;
    a.connected = true;
    a.disconnectedAt = null;
    this.capture.join(id);
    this.revision++;
    return true;
  }
  /** Called only by the authority's hazard phase, never exposed as a client command. */
  down(id: string): void {
    const a = this.actors.get(id);
    if (
      !a ||
      a.status !== 'Active' ||
      !this.playable() ||
      this.manifest ||
      this.gameMode?.gameplay.hazards === false
    )
      return;
    a.status = 'Downed';
    if (a.character) {
      a.character.activeUntil = 0;
      a.character.trail = [];
    }
    a.downedAt = this.time;
    this.capture.leave(id);
    this.drop(id);
    this.revision++;
  }
  /** Authority-only hooks used by the cooperative adapter. */
  releaseInteractions(id: string): void {
    if (this.manifest) return;
    this.drop(id);
    this.capture.leave(id);
    this.revision++;
  }
  releaseCaptureHelpers(id: string): boolean {
    const s = this.capture.snapshot();
    if (
      s.primary !== id ||
      s.result ||
      this.manifest ||
      this.phase !== 'Exploring' ||
      s.actors.length < 2 ||
      !this.active(id)
    )
      return false;
    for (const other of this.actors.keys()) if (other !== id) this.capture.leave(other);
    this.revision++;
    return true;
  }
  teamSupport(
    id: string,
    targetId: string,
    role: CharacterRoleId,
    tuning: CooperativeTuning,
  ): boolean {
    const a = this.active(id),
      target = this.active(targetId);
    if (
      !a ||
      !target ||
      a.nodeId !== target.nodeId ||
      this.phase !== 'Exploring' ||
      this.manifest ||
      a.character?.roleId !== role ||
      this.channels.has(id) ||
      this.carried(id)
    )
      return false;
    if (role === 'scout') return this.activateAbility(id) === null;
    if (role === 'technician') {
      if (id === targetId) return false;
      const amount = Math.min(
        tuning.batteryTransfer,
        a.battery,
        this.batteryCapacity(targetId) - target.battery,
      );
      if (amount <= 0) return false;
      a.battery -= amount;
      target.battery += amount;
    } else if (role === 'researcher') {
      const s = this.capture.snapshot();
      if (
        !s.primary ||
        s.primary === id ||
        s.primary !== targetId ||
        s.result ||
        !this.spatialCapture?.inRange(id)
      )
        return false;
      this.teamFocus = {
        actor: id,
        until: this.time + tuning.abilitySeconds,
        bonus: tuning.supportBonus,
      };
    } else {
      const c = this.channels.get(targetId);
      if (id === targetId || !c || c.teamSupported || !['revive', 'deposit'].includes(c.type))
        return false;
      c.duration = Math.max(c.elapsed, c.duration * (1 - tuning.supportBonus));
      c.teamSupported = true;
    }
    this.revision++;
    return true;
  }
  abort(): void {
    if (!this.manifest && !this.disposed) this.finish('SystemAbort', 'abort');
  }
  settle(): MissionError | null {
    if (!this.manifest || this.disposed) return 'phase';
    try {
      const rewards = this.settlement.settle(this.manifest);
      this.characters?.settle(
        this.manifest,
        rewards,
        new Map([...this.actors.values()].map((a) => [a.id, a.character?.roleId ?? 'scout'])),
      );
      this.rewards = rewards;
    } catch {
      return 'settlement';
    }
    this.phase = 'Settlement';
    return null;
  }
  endAnomalyCycle(): void {
    if (!this.manifest && this.playable()) this.finish('Lost', 'anomaly');
  }
  command(actorId: string, command: MissionCommand): MissionReceipt {
    const previous = this.last.get(actorId),
      serialized = JSON.stringify(command);
    if (previous?.receipt.sequence === command.sequence && previous.command === serialized)
      return previous.receipt;
    let error: MissionError | null;
    if (
      this.disposed ||
      command.missionId !== this.id ||
      !Number.isSafeInteger(command.sequence) ||
      command.sequence < 1 ||
      !Number.isSafeInteger(command.expectedRevision) ||
      !this.actors.has(actorId)
    )
      error = 'invalid';
    else if (previous && command.sequence <= previous.receipt.sequence) error = 'stale';
    else if (command.expectedRevision !== this.revision) error = 'stale';
    else error = this.apply(actorId, command.action, command.sequence);
    if (!error) this.revision++;
    const receipt = { sequence: command.sequence, ok: !error, error, revision: this.revision };
    if (!previous || command.sequence > previous.receipt.sequence)
      this.last.set(actorId, { command: serialized, receipt });
    return receipt;
  }
  private apply(id: string, action: MissionAction, sequence: number): MissionError | null {
    const actor = this.actors.get(id)!;
    if (action.type === 'settle') {
      return this.settle();
    }
    if (this.manifest) return 'phase';
    if (action.type === 'leave') {
      this.capture.leave(id);
      if (this.phase === 'Created' || this.phase === 'Preparing') {
        this.actors.delete(id);
        this.discoveries.delete(id);
        this.resetReady();
        return null;
      }
      actor.status = 'Abandoned';
      actor.connected = false;
      this.drop(id);
      return null;
    }
    if (!actor.connected || actor.status === 'Abandoned' || actor.status === 'Lost') return 'actor';
    if (action.type === 'character') {
      if (!this.characters) return 'invalid';
      const editable = ['Created', 'Preparing'].includes(this.phase);
      const error = this.characters.player(id).command(action.action, editable);
      if (error) return error;
      actor.character!.roleId = this.characters.player(id).snapshot().selectedRole;
      actor.battery = this.characters.player(id).role().stats.batteryCapacity;
      this.resetReady();
      return null;
    }
    if (action.type === 'prepare') {
      if (this.phase !== 'Created') return 'phase';
      this.phase = 'Preparing';
      return null;
    }
    if (action.type === 'configure') {
      if (
        this.gameMode &&
        (action.definitionId !== this.definition.id || action.difficulty !== 'standard')
      )
        return 'invalid';
      if (this.phase !== 'Preparing' || id !== this.leader()) return 'phase';
      const definition = this.catalog.missions.find((m) => m.id === action.definitionId);
      if (!definition || !Object.hasOwn(this.catalog.rules.difficulty, action.difficulty))
        return 'invalid';
      this.definition = definition;
      this.difficulty = action.difficulty;
      this.resetReady();
      return null;
    }
    if (action.type === 'ready') {
      if (this.phase !== 'Preparing') return 'phase';
      actor.ready = !actor.ready;
      return null;
    }
    if (action.type === 'deploy') {
      if (this.phase !== 'Preparing' || id !== this.leader()) return 'phase';
      if ([...this.actors.values()].some((a) => !a.connected || !a.ready || a.status !== 'Active'))
        return 'notReady';
      this.phase = 'Loading';
      this.loadingAt = this.sessionTime;
      return null;
    }
    if (action.type === 'loaded') {
      if (this.phase !== 'Loading') return 'phase';
      actor.loaded = true;
      if ([...this.actors.values()].every((a) => a.loaded && a.connected)) this.phase = 'Exploring';
      return null;
    }
    if (!this.playable()) return 'phase';
    if (action.type === 'cancel') {
      if (this.carried(id)?.partnerId) this.drop(id);
      this.channels.delete(id);
      if (
        this.launch &&
        actor.status === 'Active' &&
        actor.nodeId === this.catalog.extractionNode
      ) {
        this.launch = null;
        this.phase = 'Exploring';
      }
      return null;
    }
    if (this.carried(id)?.partnerId && !['drop', 'move', 'deposit'].includes(action.type))
      return 'busy';
    if (action.type === 'revive') {
      const target = this.actors.get(action.targetId);
      if (
        !target ||
        target.status !== 'Downed' ||
        target.tokens < 1 ||
        (actor.status !== 'Active' && id !== target.id)
      )
        return 'actor';
      if (target.nodeId !== actor.nodeId) return 'position';
      if ([...this.channels.values()].some((c) => c.type === 'revive' && c.target === target.id))
        return 'busy';
      return this.channel(id, 'revive', target.id, this.catalog.rules.reviveSeconds);
    }
    if (!this.active(id)) return 'actor';
    if (action.type === 'ability') return this.activateAbility(id);
    if (action.type === 'move') {
      if (
        this.carried(id)?.partnerId === id ||
        this.reserved === id ||
        !this.catalog.nodes.find((n) => n.id === actor.nodeId)?.links.includes(action.nodeId)
      )
        return 'position';
      return this.channel(
        id,
        'move',
        action.nodeId,
        this.catalog.rules.travelSeconds * (1 - this.reduction(id, 'travel')),
      );
    }
    if (action.type === 'capture') {
      if (this.phase !== 'Exploring') return 'phase';
      this.capture.join(id);
      return this.capture.command(id, {
        sessionId: `${this.id}/capture`,
        sequence,
        attempt: action.attempt,
        action: action.action,
      })
        ? null
        : 'invalid';
    }
    if (action.type === 'drop') {
      const item = this.cargo.find((c) => c.id === action.itemId);
      if (!item || (item.owner !== id && item.partnerId !== id) || item.custody !== 'carried')
        return 'custody';
      this.drop(id);
      return null;
    }
    if (this.channels.has(id) || this.reserved === id) return 'busy';
    if (action.type === 'task') {
      const task = this.catalog.nodes.find((n) => n.id === actor.nodeId)?.task;
      if (!task) return 'position';
      if (
        task === 'support' &&
        ![...this.actors.values()].some(
          (a) =>
            a.nodeId === actor.nodeId &&
            a.status === 'Active' &&
            a.battery < this.batteryCapacity(a.id),
        )
      )
        return 'notReady';
      return this.channel(
        id,
        'task',
        actor.nodeId,
        this.catalog.rules.taskSeconds *
          (task === 'research' ? 1 - this.reduction(id, 'research', 'focus') : 1),
      );
    }
    if (action.type === 'launch') {
      if (this.phase !== 'Exploring' || actor.nodeId !== this.catalog.extractionNode)
        return 'position';
      const warnings =
        this.objectives().some((o) => o.required && o.state !== 'Satisfied') ||
        [...this.actors.values()].some(
          (a) =>
            ['Active', 'Downed'].includes(a.status) && a.nodeId !== this.catalog.extractionNode,
        ) ||
        this.cargo.some((c) => c.custody === 'carried');
      if (warnings && action.confirmedRevision !== this.revision) return 'confirmation';
      return this.channel(id, 'launch', '', this.catalog.rules.launchHoldSeconds);
    }
    if (!('itemId' in action)) return 'invalid';
    const item = this.cargo.find((c) => c.id === action.itemId);
    if (!item) return 'custody';
    if (action.type === 'carryOffer') {
      if (
        item.owner !== id ||
        item.custody !== 'carried' ||
        item.partnerId ||
        item.kind !== 'artifact'
      )
        return 'custody';
      item.carryOffered = !item.carryOffered;
      return null;
    }
    if (action.type === 'carryJoin') {
      const owner = item.owner && this.active(item.owner);
      if (
        item.kind !== 'artifact' ||
        item.custody !== 'carried' ||
        !owner ||
        item.partnerId ||
        !item.carryOffered ||
        item.owner === id ||
        this.carried(id) ||
        this.channels.has(owner.id)
      )
        return 'custody';
      if (owner.nodeId !== actor.nodeId) return 'position';
      item.partnerId = id;
      item.carryOffered = false;
      if (!item.contributors.includes(id)) item.contributors.push(id);
      return null;
    }
    if (action.type === 'pickup') {
      if (this.carried(id) || item.custody !== 'world') return 'custody';
      if (item.nodeId !== actor.nodeId) return 'position';
      item.custody = 'carried';
      item.owner = id;
      item.contributors = [id];
      return null;
    }
    if (actor.nodeId !== this.catalog.extractionNode || this.launch) return 'position';
    if (action.type === 'deposit') {
      if (item.owner !== id || item.custody !== 'carried') return 'custody';
      return this.channel(
        id,
        'deposit',
        item.id,
        this.catalog.rules.depositSeconds * (1 - this.reduction(id, 'deposit', 'steady')),
      );
    }
    if (action.type === 'withdraw') {
      if (item.custody !== 'escrow' || this.carried(id)) return 'custody';
      item.custody = 'carried';
      item.owner = id;
      item.deliveredAt = null;
      return null;
    }
    return 'invalid';
  }
  private batteryCapacity(id: string): number {
    return this.characters?.player(id).role().stats.batteryCapacity ?? 100;
  }
  private reduction(
    id: string,
    effect: 'travel' | 'drain' | 'research' | 'deposit',
    activeKind?: 'focus' | 'steady',
  ): number {
    if (!this.characters) return 0;
    const p = this.characters.player(id),
      actor = this.actors.get(id)!;
    const base = characterReduction(this.characters.catalog, p.snapshot(), effect);
    const active =
      activeKind &&
      p.role().active.kind === activeKind &&
      actor.character &&
      actor.character.activeUntil > this.time
        ? p.role().active.power
        : 0;
    return Math.min(this.characters.catalog.powerCap, base + active);
  }
  private activateAbility(id: string): MissionError | null {
    const a = this.actors.get(id)!;
    if (!this.characters || !a.character) return 'invalid';
    if (this.phase !== 'Exploring') return 'phase';
    if (this.channels.has(id) || this.reserved === id || this.time < a.character.readyAt)
      return 'busy';
    const p = this.characters.player(id),
      c = this.characters.catalog,
      role = p.role(),
      active = role.active;
    let trail: string[] = [];
    if (active.kind === 'trail') {
      const queue = [[a.nodeId]],
        seen = new Set<string>();
      while (queue.length) {
        const path = queue.shift()!,
          node = path[path.length - 1]!;
        if (seen.has(node)) continue;
        seen.add(node);
        if (node === this.catalog.extractionNode) {
          trail = path;
          break;
        }
        for (const next of this.catalog.nodes.find((n) => n.id === node)!.links) {
          if (this.visited.get(id)!.has(next) && !seen.has(next)) queue.push([...path, next]);
        }
      }
      if (trail.length < 2) return 'notReady';
    }
    if (active.kind === 'battery') {
      if (a.battery >= role.stats.batteryCapacity) return 'notReady';
      a.battery = Math.min(role.stats.batteryCapacity, a.battery + active.power);
    }
    if (
      active.kind === 'focus' &&
      (this.catalog.nodes.find((n) => n.id === a.nodeId)?.task !== 'research' ||
        this.facts.some((f) => f.metric === 'research' && f.key === a.nodeId))
    )
      return 'notReady';
    if (active.kind === 'steady' && !this.carried(id)) return 'notReady';
    a.character.trail = trail;
    a.character.activeUntil =
      this.time + active.durationSeconds * (1 + characterReduction(c, p.snapshot(), 'duration'));
    a.character.readyAt =
      this.time + active.cooldownSeconds * (1 - characterReduction(c, p.snapshot(), 'cooldown'));
    return null;
  }
  private leader(): string | undefined {
    return [...this.actors.values()].find((a) => a.connected && a.status === 'Active')?.id;
  }
  private channel(
    id: string,
    type: Channel['type'],
    target: string,
    duration: number,
  ): MissionError | null {
    if (this.channels.has(id)) return 'busy';
    this.channels.set(id, { type, target, duration, elapsed: 0, revision: this.revision + 1 });
    return null;
  }
  private record(metric: ObjectiveMetric, key: string, participants: string[]): void {
    if (this.gameMode?.id === 'endless' && metric === 'stabilization')
      key = `${key}/wave/${this.waves()}`;
    if (
      this.facts.some(
        (f) => f.metric === metric && f.key === key && f.participants.length >= participants.length,
      )
    )
      return;
    this.facts.push({ metric, key, at: this.time, participants: [...participants] });
    if (metric === 'research' || metric === 'secret' || metric === 'story') {
      for (const a of this.actors.values())
        if (['Active', 'Downed'].includes(a.status))
          this.discoveries.get(a.id)!.add(`${metric}/${key}`);
    }
  }
  private objectives(): ObjectiveProgress[] {
    return this.definition.objectives.map((o) => {
      const cutoff = o.withinSeconds ?? Infinity;
      const cargo = this.cargo.filter(
        (c) =>
          c.custody === 'escrow' &&
          (c.deliveredAt ?? Infinity) <= cutoff + epsilon &&
          c.contributors.length >= o.participants,
      );
      let current: number;
      if (o.metric === 'artifactValue')
        current = cargo.filter((c) => c.kind === 'artifact').reduce((s, c) => s + c.value, 0);
      else if (o.metric === 'spirits') current = cargo.filter((c) => c.kind === 'spirit').length;
      else if (o.metric === 'transport') current = cargo.filter((c) => c.special).length;
      else
        current = new Set(
          this.facts
            .filter(
              (f) =>
                f.metric === o.metric &&
                f.at <= cutoff + epsilon &&
                f.participants.length >= o.participants,
            )
            .map((f) => f.key),
        ).size;
      return {
        ...o,
        current,
        state:
          current >= o.target
            ? 'Satisfied'
            : this.time > cutoff + epsilon
              ? 'Impossible'
              : 'Pending',
      };
    });
  }
  step(dt: number): void {
    if (!Number.isFinite(dt) || dt <= 0 || dt > 0.1)
      throw new AppError('INVALID_MISSION_STEP', 'Use a fixed step no larger than 100 ms');
    if (this.disposed || this.manifest) return;
    this.sessionTime += dt;
    for (const a of this.actors.values()) {
      if (
        !a.connected &&
        a.disconnectedAt !== null &&
        this.sessionTime - a.disconnectedAt + epsilon >=
          this.catalog.rules.disconnectGraceSeconds &&
        ['Active', 'Downed'].includes(a.status)
      ) {
        if (this.phase === 'Loading') {
          this.abort();
          return;
        }
        a.status = 'Abandoned';
        this.drop(a.id);
        this.revision++;
        if (['Created', 'Preparing'].includes(this.phase)) {
          this.actors.delete(a.id);
          this.discoveries.delete(a.id);
          this.capture.leave(a.id);
        }
      }
    }
    if (
      this.phase === 'Loading' &&
      this.sessionTime - this.loadingAt >= this.catalog.rules.disconnectGraceSeconds
    ) {
      this.abort();
      return;
    }
    if (!this.playable()) return;
    this.time += dt;
    for (const a of this.actors.values()) {
      if (a.character && this.time >= a.character.activeUntil) a.character.trail = [];
    }
    for (const a of this.actors.values()) {
      if (
        a.status === 'Downed' &&
        this.time - a.downedAt! + epsilon >= this.catalog.rules.bleedoutSeconds
      ) {
        a.status = 'Lost';
        this.drop(a.id);
        this.revision++;
      }
      const hazardous = this.catalog.nodes.find((n) => n.id === a.nodeId)?.hazard;
      if (this.gameMode?.id === 'endless' && !hazardous) a.exposure = 0;
      if (a.status === 'Active' && this.gameMode?.gameplay.hazards !== false && hazardous) {
        a.exposure += dt;
        if (
          a.exposure + epsilon >=
          gameModeHazardSeconds(this.catalog.rules, this.gameMode, this.time)
        ) {
          a.exposure = 0;
          this.down(a.id);
        }
      }
    }
    if (this.time > this.deadline() + epsilon) {
      this.finish('Lost', 'deadline');
      return;
    }
    this.capture.step(dt);
    const evidence = this.capture.snapshot().evidence;
    for (const e of evidence)
      this.record('research', `evidence/${e.type}/${e.code}`, [
        this.capture.snapshot().primary ?? '',
      ]);
    // Hazards and bleedout precede all interaction/manifest commits.
    for (const c of this.channels.values()) c.elapsed += dt;
    const completed = [...this.channels].filter(([, c]) => c.elapsed + epsilon >= c.duration);
    for (const [id, c] of completed) {
      const a = this.actors.get(id)!;
      if (
        !a.connected ||
        (a.status !== 'Active' &&
          !(c.type === 'revive' && c.target === id && a.status === 'Downed'))
      ) {
        this.channels.delete(id);
        continue;
      }
      if (c.type === 'move') {
        const cargo = this.carried(id);
        if (cargo) cargo.nodeId = c.target;
        const partner = cargo?.partnerId && this.active(cargo.partnerId);
        if (partner && cargo?.owner === id) {
          partner.nodeId = c.target;
          this.visited.get(partner.id)!.add(c.target);
        }
        a.nodeId = c.target;
        this.visited.get(id)!.add(c.target);
        this.channels.delete(id);
      }
      if (c.type === 'deposit') {
        const item = this.carried(id);
        if (item?.id === c.target && a.nodeId === this.catalog.extractionNode && !this.launch) {
          item.custody = 'escrow';
          item.owner = null;
          item.partnerId = null;
          item.carryOffered = false;
          item.nodeId = a.nodeId;
          item.deliveredAt = this.time;
        }
        this.channels.delete(id);
      }
      if (c.type === 'task') {
        // Hold the first finisher while an overlapping helper completes the same channel.
        // Network participants need not begin on the very same simulation tick.
        if (
          [...this.channels].some(
            ([other, peer]) =>
              other !== id &&
              peer.type === 'task' &&
              peer.target === c.target &&
              peer.elapsed + epsilon < peer.duration &&
              this.active(other)?.nodeId === c.target,
          )
        )
          continue;
        const task = this.catalog.nodes.find((n) => n.id === c.target)?.task;
        const participants = completed
          .filter(
            ([other, channel]) =>
              channel.type === 'task' &&
              channel.target === c.target &&
              this.active(other)?.nodeId === c.target,
          )
          .map(([other]) => other);
        if (task && a.nodeId === c.target) {
          if (task === 'support') {
            const recipients = [...this.actors.values()].filter(
              (member) =>
                member.nodeId === c.target &&
                member.status === 'Active' &&
                member.battery < this.batteryCapacity(member.id),
            );
            if (recipients.length) {
              for (const member of recipients) member.battery = this.batteryCapacity(member.id);
              this.record(task, c.target, participants);
            }
          } else this.record(task, c.target, participants);
        }
        this.channels.delete(id);
      }
      if (c.type === 'revive') {
        const target = this.actors.get(c.target);
        if (target?.status === 'Downed' && target.tokens > 0 && target.nodeId === a.nodeId) {
          target.tokens--;
          target.status = 'Active';
          this.capture.join(target.id);
          target.downedAt = null;
          target.exposure = 0;
          this.record('support', `revive/${target.id}`, [id]);
        }
        this.channels.delete(id);
      }
      if (c.type === 'launch') {
        this.channels.delete(id);
        if (c.revision === this.revision && a.nodeId === this.catalog.extractionNode) {
          this.phase = 'Extraction';
          this.launch = {
            operator: id,
            elapsed: -dt,
            duration: this.catalog.rules.countdownSeconds,
            revision: this.revision + 1,
          };
        }
      }
      this.revision++;
    }
    if (this.launch) {
      const a = this.active(this.launch.operator);
      if (
        !a ||
        a.nodeId !== this.catalog.extractionNode ||
        this.channels.has(a.id) ||
        this.launch.revision !== this.revision
      ) {
        this.launch = null;
        this.phase = 'Exploring';
        this.revision++;
      } else this.launch.elapsed += dt;
    }
    const viable = [...this.actors.values()].some(
      (a) =>
        a.status === 'Active' ||
        (a.status === 'Downed' &&
          a.tokens > 0 &&
          this.time - a.downedAt! + this.catalog.rules.reviveSeconds <
            this.catalog.rules.bleedoutSeconds &&
          this.time + this.catalog.rules.reviveSeconds <= this.deadline()),
    );
    if (!viable)
      this.finish(
        [...this.actors.values()].every((a) => a.status === 'Abandoned') ? 'Abandoned' : 'Lost',
        [...this.actors.values()].every((a) => a.status === 'Abandoned') ? 'disconnect' : 'wipe',
      );
    else if (
      this.launch &&
      this.launch.elapsed + epsilon >= this.launch.duration &&
      this.time <= this.deadline() + epsilon
    )
      this.finish(
        this.objectives()
          .filter((o) => o.required)
          .every((o) => o.state === 'Satisfied')
          ? 'Success'
          : 'Withdrawn',
        'launch',
      );
    else if (this.time + epsilon >= this.deadline()) this.finish('Lost', 'deadline');
  }
  private finish(outcome: MissionManifest['outcome'], reason: MissionManifest['reason']): void {
    if (this.manifest) return;
    const launched = reason === 'launch';
    const objectives = this.objectives().map((o) => ({
      ...o,
      state: launched && o.state === 'Satisfied' ? ('Committed' as const) : o.state,
    }));
    for (const a of this.actors.values()) {
      if (['Active', 'Downed'].includes(a.status))
        a.status =
          launched && a.nodeId === this.catalog.extractionNode
            ? 'Extracted'
            : launched
              ? 'LeftBehind'
              : 'Lost';
    }
    const cargo = launched
      ? this.cargo
          .filter((c) => c.custody === 'escrow')
          .map((c) => ({ ...c, custody: 'extracted' as const }))
      : [];
    this.manifest = freeze(
      copy({
        ...this.modeState(),
        missionId: this.id,
        definitionId: this.definition.id,
        contentVersion: this.catalog.version,
        outcome,
        reason,
        at: this.time,
        training: this.definition.training,
        difficulty: this.catalog.rules.difficulty[this.difficulty],
        rules: this.catalog.rules,
        cargo,
        objectives,
        players: [...this.actors.values()].map((a) => ({
          id: a.id,
          status: a.status,
          discoveries: [...this.discoveries.get(a.id)!],
        })),
        returned: [...this.actors.values()].filter((a) => a.status === 'Extracted').length,
      }),
    );
    for (const c of this.cargo) {
      c.custody = cargo.some((v) => v.id === c.id) ? 'extracted' : 'lost';
      c.owner = null;
    }
    this.channels.clear();
    this.launch = null;
    this.phase = launched ? 'Completed' : 'Failed';
    this.revision++;
  }
  snapshot(): MissionSnapshot {
    const objectives = this.manifest?.objectives ?? this.objectives();
    return copy({
      ...(this.characters
        ? {
            characters: Object.fromEntries(
              [...this.actors.keys()].map((id) => [id, this.characters!.player(id).snapshot()]),
            ),
          }
        : {}),
      ...this.modeState(),
      id: this.id,
      phase: this.phase,
      definition: {
        ...this.definition,
        objectives: this.definition.objectives.filter(
          (o) => !o.hidden || objectives.find((p) => p.id === o.id)!.current > 0,
        ),
      },
      difficulty: this.difficulty,
      time: this.time,
      revision: this.revision,
      actors: [...this.actors.values()],
      cargo: this.cargo,
      objectives: objectives.filter((o) => !o.hidden || o.current > 0),
      channels: [...this.channels].map(([actorId, c]) => ({
        actorId,
        type: c.type,
        elapsed: c.elapsed,
        duration: c.duration,
      })),
      launch: this.launch && {
        operator: this.launch.operator,
        elapsed: this.launch.elapsed,
        duration: this.launch.duration,
      },
      manifest: this.manifest,
      rewards: this.rewards,
      capture: this.capture.snapshot(),
    });
  }
  dispose(): void {
    this.disposed = true;
    this.channels.clear();
    this.capture.dispose();
  }
}
