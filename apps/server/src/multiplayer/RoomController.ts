import { inventoryCatalog, missionCatalog, type MultiplayerTuning } from '@da-hanh/content';
import type { LobbyCommand, LobbyError, LobbyReceipt } from '@da-hanh/protocol';
import type {
  MatchState,
  MissionCommand,
  MissionReceipt,
  PlayerState,
  RoomPhase,
  InputBatch,
  DoorCommand,
  TeamCommand,
  TeamReceipt,
} from '@da-hanh/shared';
import { MatchSimulation } from './MatchSimulation.js';

type MutablePlayer = { -readonly [K in keyof PlayerState]: PlayerState[K] };
export class RoomController {
  private readonly players = new Map<string, MutablePlayer>();
  private phase: RoomPhase = 'Waiting';
  private hostId: string | null = null;
  private revision = 0;
  private definitionId = 'collection';
  private difficulty: MatchState['difficulty'] = 'standard';
  private countdown: number | null = null;
  private age = 0;
  private idle = 0;
  private empty = 0;
  private resultsAge = 0;
  private simulation: MatchSimulation | null = null;
  constructor(
    readonly id: string,
    readonly code: string,
    private visibility: MatchState['visibility'],
    readonly capacity: number,
    private readonly tuning: MultiplayerTuning,
  ) {}
  joinable(): boolean {
    return ['Waiting', 'Preparing'].includes(this.phase) && this.players.size < this.capacity;
  }
  join(id: string, name: string): void {
    if (!this.joinable() || this.players.has(id)) throw new Error('Room unavailable');
    this.players.set(id, {
      id,
      name,
      connected: true,
      ready: false,
      loaded: false,
      character: 'scout',
      equipment: [...this.tuning.defaultEquipment],
    });
    this.hostId ??= id;
    this.resetReady();
    this.idle = 0;
    this.revision++;
  }
  private resetReady(): void {
    for (const p of this.players.values()) p.ready = false;
    this.countdown = null;
  }
  private editable(): boolean {
    return this.phase === 'Waiting' || this.phase === 'Preparing';
  }
  private electHost(): void {
    if (!this.hostId || !this.players.get(this.hostId)?.connected)
      this.hostId = [...this.players.values()].find((p) => p.connected)?.id ?? null;
  }
  command(id: string, c: LobbyCommand): LobbyReceipt {
    let error: LobbyError | null;
    if (c.roomId !== this.id || !this.players.get(id)?.connected) error = 'invalid';
    else if (c.expectedRevision !== this.revision) error = 'stale';
    else error = this.apply(id, c);
    if (!error) {
      this.revision++;
      this.idle = 0;
    }
    return { sequence: c.sequence, ok: !error, error, revision: this.revision };
  }
  private apply(id: string, { action: a }: LobbyCommand): LobbyError | null {
    const p = this.players.get(id)!;
    if (a.type === 'close') {
      if (this.phase !== 'Results') return 'phase';
      if (id !== this.hostId) return 'host';
      this.phase = 'Closed';
      return null;
    }
    if (!this.editable()) return 'phase';
    if (['prepare', 'configure', 'start', 'visibility'].includes(a.type) && id !== this.hostId)
      return 'host';
    switch (a.type) {
      case 'prepare':
        if (this.phase !== 'Waiting') return 'phase';
        this.phase = 'Preparing';
        this.resetReady();
        break;
      case 'visibility':
        this.visibility = a.visibility;
        this.resetReady();
        break;
      case 'configure':
        if (!missionCatalog.missions.some((m) => m.id === a.definitionId)) return 'invalid';
        this.definitionId = a.definitionId;
        this.difficulty = a.difficulty;
        this.resetReady();
        break;
      case 'character':
        p.character = a.character;
        this.resetReady();
        break;
      case 'equipment': {
        const items = a.equipment.map((id) => inventoryCatalog.items.find((i) => i.id === id));
        if (
          a.equipment.length > this.tuning.maxEquipment ||
          new Set(a.equipment).size !== a.equipment.length ||
          items.some((i) => !i || !this.tuning.defaultEquipment.includes(i.id)) ||
          !this.tuning.requiredEquipment.every((id) => a.equipment.includes(id)) ||
          items.reduce((sum, i) => sum + (i?.weightGrams ?? 0), 0) > inventoryCatalog.maxWeightGrams
        )
          return 'equipment';
        p.equipment = [...a.equipment];
        this.resetReady();
        break;
      }
      case 'ready':
        if (this.phase !== 'Preparing') return 'phase';
        p.ready = a.ready;
        this.countdown = null;
        break;
      case 'start':
        if (this.phase !== 'Preparing') return 'phase';
        if (!this.allReady()) return 'notReady';
        if (this.countdown !== null) return 'phase';
        this.countdown = this.tuning.readyCountdownSeconds;
        break;
    }
    return null;
  }
  private allReady(): boolean {
    return this.players.size > 0 && [...this.players.values()].every((p) => p.ready && p.connected);
  }
  match(id: string, command: MissionCommand): MissionReceipt {
    const fail: MissionReceipt = {
      sequence: command.sequence,
      ok: false,
      error: 'phase',
      revision: this.simulation?.snapshot().revision ?? 0,
    };
    if (
      !this.players.get(id)?.connected ||
      !this.simulation ||
      !['Loading', 'Playing', 'Extracting'].includes(this.phase)
    )
      return fail;
    const result = this.simulation.command(id, command);
    this.syncPhase();
    return result;
  }
  private syncPhase(): void {
    const mission = this.simulation?.snapshot();
    if (!mission || this.phase === 'Closed') return;
    const phase: RoomPhase = mission.manifest
      ? 'Results'
      : mission.phase === 'Loading'
        ? 'Loading'
        : mission.phase === 'Extraction'
          ? 'Extracting'
          : 'Playing';
    if (phase !== this.phase) {
      this.phase = phase;
      this.revision++;
    }
    for (const a of mission.actors) {
      const p = this.players.get(a.id);
      if (p) p.loaded = a.loaded;
    }
  }
  team(id: string, command: TeamCommand): TeamReceipt {
    if (
      !this.players.get(id)?.connected ||
      !this.simulation ||
      !['Playing', 'Extracting'].includes(this.phase)
    )
      return { sequence: command.sequence, ok: false, error: 'phase' };
    return this.simulation.team(id, command);
  }
  input(id: string, batch: InputBatch): boolean {
    return !!this.players.get(id)?.connected && !!this.simulation?.input(id, batch);
  }
  door(id: string, command: DoorCommand): boolean {
    return !!this.players.get(id)?.connected && !!this.simulation?.door(id, command);
  }
  disconnect(id: string): void {
    const p = this.players.get(id);
    if (!p) return;
    p.connected = false;
    if (this.editable()) this.resetReady();
    this.simulation?.disconnect(id);
    this.electHost();
    this.revision++;
  }
  reconnect(id: string): boolean {
    const p = this.players.get(id);
    if (
      !p ||
      p.connected ||
      this.phase === 'Closed' ||
      (this.simulation && !this.simulation.reconnect(id))
    )
      return false;
    p.connected = true;
    this.empty = 0;
    this.electHost();
    this.revision++;
    return true;
  }
  leave(id: string): void {
    if (!this.players.has(id)) return;
    this.simulation?.leave(id);
    if (this.editable()) {
      this.players.delete(id);
      this.resetReady();
    } else {
      this.players.get(id)!.connected = false;
    }
    this.electHost();
    this.revision++;
    // No held transport seats remain after every participant deliberately leaves.
  }
  step(dt: number): void {
    if (this.phase === 'Closed') return;
    this.age += dt;
    this.idle += dt;
    if (![...this.players.values()].some((p) => p.connected)) this.empty += dt;
    else this.empty = 0;
    if (this.countdown !== null) {
      if (!this.allReady()) this.countdown = null;
      else {
        this.countdown = Math.max(0, this.countdown - dt);
        if (this.countdown < 1e-8) {
          this.simulation = new MatchSimulation(
            this.id,
            [...this.players.values()],
            this.definitionId,
            this.difficulty,
            this.tuning,
          );
          this.phase = 'Loading';
          this.countdown = null;
          this.revision++;
        }
      }
    }
    this.simulation?.step(dt);
    this.syncPhase();
    if (this.phase === 'Results') this.resultsAge += dt;
    if (
      this.empty >= this.tuning.abandonedRoomSeconds ||
      (this.editable() && this.idle >= this.tuning.idleRoomSeconds) ||
      this.resultsAge >= this.tuning.resultsSeconds ||
      this.age >= this.tuning.maximumRoomSeconds
    )
      this.close();
  }
  close(): void {
    if (this.phase !== 'Closed') {
      this.phase = 'Closed';
      this.revision++;
    }
  }
  snapshot(): MatchState {
    const mission = this.simulation?.snapshot() ?? null;
    return {
      id: this.id,
      code: this.code,
      phase: this.phase,
      visibility: this.visibility,
      capacity: this.capacity,
      hostId: this.hostId,
      revision: this.revision,
      definitionId: this.definitionId,
      difficulty: this.difficulty,
      startIn: this.countdown,
      players: [...this.players.values()].map((p) => ({ ...p, equipment: [...p.equipment] })),
      entities:
        mission?.cargo.map(({ id, nodeId, kind, custody, owner }) => ({
          id,
          nodeId,
          kind,
          custody,
          owner,
        })) ?? [],
      mission,
      cooperation: this.simulation?.cooperation.snapshot() ?? null,
      network: this.tuning,
      world: this.simulation?.world.snapshot() ?? null,
    };
  }
  dispose(): void {
    this.close();
    this.simulation?.dispose();
    this.players.clear();
  }
}
