import {
  AnomalyDirector,
  GhostRegistry,
  GhostSystem,
  chamberOrigin,
  predictMovement,
  neutralInput,
  type MissionSystem,
} from '@da-hanh/game-core';
import {
  anomalyTuning,
  ghostCatalog,
  missionCatalog,
  type MultiplayerTuning,
} from '@da-hanh/content';
import type {
  DoorCommand,
  MissionAction,
  InputBatch,
  MovementInput,
  NetworkWorld,
  ReplicatedPlayer,
  ReplicatedArtifact,
  ReplicatedDoor,
  PlayerState,
  MapPosition,
  GhostWorld,
  AnomalyContext,
} from '@da-hanh/shared';

/** World ownership remains with the mission ledger; this adapter adds continuous chamber poses. */
export class WorldSimulation {
  private tick = 0;
  private time = 0;
  private readonly players = new Map<string, ReplicatedPlayer>();
  private readonly queues = new Map<string, Map<number, MovementInput>>();
  private readonly doors = new Map<string, ReplicatedDoor>();
  private readonly artifacts = new Map<string, ReplicatedArtifact>();
  private readonly lastDoor = new Map<string, number>();
  private readonly damage = new Map<string, number>();
  private readonly kits = new Map<string, readonly string[]>();
  readonly anomaly: AnomalyDirector;
  readonly ghosts: GhostSystem;
  constructor(
    private readonly mission: MissionSystem,
    roster: readonly PlayerState[],
    private readonly tuning: MultiplayerTuning,
  ) {
    for (const node of missionCatalog.nodes) {
      const origin = chamberOrigin(node.id, missionCatalog.nodes);
      this.doors.set(node.id, {
        id: node.id,
        nodeId: node.id,
        position: origin,
        open: true,
        version: 0,
      });
    }
    for (const p of roster) {
      const nodeId = missionCatalog.extractionNode;
      const origin = chamberOrigin(nodeId, missionCatalog.nodes);
      this.players.set(p.id, {
        id: p.id,
        nodeId,
        epoch: 0,
        position: { ...origin, z: 2 },
        yaw: 0,
        pitch: 0,
        animation: 'Idle',
        acknowledgedInput: 0,
        input: null,
        connected: true,
      });
      this.queues.set(p.id, new Map());
      this.kits.set(p.id, [...p.equipment]);
    }
    this.anomaly = new AnomalyDirector(mission.id, anomalyTuning, {
      // Only non-topological leases are enabled in the chamber adapter.
      targets: (type) =>
        ['powerOutage', 'deviceNoise', 'falseLight'].includes(type)
          ? missionCatalog.nodes.map((n) => n.id)
          : [],
      safe: () => true,
      apply: () => true,
      release: () => true,
      endCycle: () => mission.endAnomalyCycle(),
    });
    const origin = chamberOrigin(missionCatalog.ghostNode, missionCatalog.nodes);
    const graph = {
      nodes: [
        [0, 0],
        [-2, 2],
        [2, 2],
        [2, -2],
        [-2, -2],
      ].map(([x, z], i) => ({
        id: String(i),
        roomId: missionCatalog.ghostNode,
        position: { x: origin.x + x!, z: z! },
      })),
      edges: [1, 2, 3, 4].map((i) => ({ from: '0', to: String(i), cost: Math.sqrt(8) })),
    };
    const clear = (a: MapPosition, b: MapPosition) => {
      if (
        Math.abs(a.x - origin.x) > 3.6 ||
        Math.abs(b.x - origin.x) > 3.6 ||
        Math.abs(a.z) > 3.6 ||
        Math.abs(b.z) > 3.6
      )
        return false;
      return this.doors.get(missionCatalog.ghostNode)!.open || a.z * b.z > 0;
    };
    const world: GhostWorld = {
      actors: () => {
        const snapshot = mission.snapshot();
        return [...this.players.values()].map((p) => ({
          id: p.id,
          position: p.position,
          roomId: p.nodeId,
          active: snapshot.actors.some((a) => a.id === p.id && a.status === 'Active'),
          protected: p.nodeId !== missionCatalog.ghostNode,
          light: 1,
          carryingArtifact: snapshot.cargo.some((c) => c.owner === p.id),
          resonance: snapshot.capture.primary === p.id,
        }));
      },
      stimuli: () => [],
      lineOfSight: clear,
      segmentClear: clear,
      portalHops: (a, b) => (a === b ? 0 : null),
      roomAt: () => missionCatalog.ghostNode,
      lightAt: () => 1,
      // Resonance CaptureSession owns capsule reservation and sealing, not the AI's lab channel.
      captureContext: () => null,
      reserveCapture: () => false,
      releaseCapture: () => {},
      sealCapture: () => false,
      effect: () => {},
      damage: (id, amount) => {
        const total = (this.damage.get(id) ?? 0) + amount;
        this.damage.set(id, total);
        if (total >= 100) {
          mission.down(id);
          this.damage.set(id, 0);
        }
      },
    };
    this.ghosts = new GhostSystem(new GhostRegistry(ghostCatalog), graph, world);
    this.ghosts.spawn(`${mission.id}/ghost`, ghostCatalog.ghosts[0]!.id, '0');
    this.ghosts.wake(`${mission.id}/ghost`);
    mission.setSpatialCapture({
      inRange: (id) => {
        const p = this.players.get(id),
          g = [...this.ghosts.ghosts.values()][0];
        return (
          !!p &&
          !!g &&
          p.nodeId === missionCatalog.ghostNode &&
          Math.hypot(p.position.x - g.position.x, p.position.z - g.position.z) <=
            ghostCatalog.tuning.captureRange &&
          clear(p.position, g.position)
        );
      },
      anomaly: () => this.anomaly.level / 100,
    });
    this.sync();
  }
  input(id: string, batch: InputBatch): boolean {
    const p = this.players.get(id),
      snapshot = this.mission.snapshot();
    if (
      batch.serverTick > this.tick ||
      ((this.tick - batch.serverTick) * 1000) / this.tuning.fixedStepHz >
        this.tuning.maxInputAgeMs ||
      batch.roomId !== this.mission.id ||
      !p?.connected ||
      p.epoch !== batch.epoch ||
      !['Exploring', 'Extraction'].includes(snapshot.phase) ||
      snapshot.manifest
    )
      return false;
    const queue = this.queues.get(id)!;
    for (const input of batch.inputs) {
      if (
        input.sequence <= p.acknowledgedInput ||
        input.sequence > p.acknowledgedInput + this.tuning.maxPendingInputs ||
        queue.has(input.sequence)
      )
        continue;
      if (queue.size < this.tuning.maxPendingInputs) queue.set(input.sequence, input);
    }
    return true;
  }
  door(id: string, c: DoorCommand): boolean {
    if (c.sequence <= (this.lastDoor.get(id) ?? 0)) return false;
    this.lastDoor.set(id, c.sequence);
    const p = this.players.get(id),
      d = this.doors.get(c.doorId),
      s = this.mission.snapshot();
    if (
      c.roomId !== this.mission.id ||
      !p?.connected ||
      !d ||
      d.nodeId !== p.nodeId ||
      s.manifest ||
      !['Exploring', 'Extraction'].includes(s.phase) ||
      !s.actors.some((a) => a.id === id && a.status === 'Active') ||
      d.version !== c.expectedVersion ||
      Math.hypot(p.position.x - d.position.x, p.position.z) > 2.5
    )
      return false;
    if (
      !c.open &&
      s.channels.some(
        (channel) =>
          channel.type === 'move' && this.players.get(channel.actorId)?.nodeId === d.nodeId,
      )
    )
      return false;
    if (
      !c.open &&
      [...this.players.values()].some((a) => a.nodeId === d.nodeId && Math.abs(a.position.z) < 0.5)
    )
      return false;
    if (
      !c.open &&
      [...this.ghosts.ghosts.values()].some(
        (g) => g.roomId === d.nodeId && Math.abs(g.position.z) < 0.5,
      )
    )
      return false;
    this.doors.set(d.id, { ...d, open: c.open, version: d.version + 1 });
    return true;
  }
  canInteract(id: string, action: MissionAction): boolean {
    const p = this.players.get(id);
    if (!p) return false;
    const nearby = (position: { x: number; z: number }) =>
      Math.hypot(p.position.x - position.x, p.position.z - position.z) <= 2.5;
    if (action.type === 'pickup') {
      const item = this.artifacts.get(action.itemId);
      return !!item && nearby(item.position);
    }
    if (action.type === 'revive') {
      const target = this.players.get(action.targetId);
      return !!target && nearby(target.position);
    }
    if (['deposit', 'withdraw', 'launch', 'task'].includes(action.type))
      return nearby({ ...chamberOrigin(p.nodeId, missionCatalog.nodes), z: 2 });
    return true;
  }
  canTravel(id: string, destination: string): boolean {
    const p = this.players.get(id);
    return !!p && this.doors.get(p.nodeId)!.open && !!this.doors.get(destination)?.open;
  }
  disconnect(id: string): void {
    this.queues.get(id)?.clear();
    const p = this.players.get(id);
    if (p)
      this.players.set(id, {
        ...p,
        epoch: p.epoch + 1,
        connected: false,
        input: null,
        animation: 'Idle',
      });
  }
  /** Called after every ledger mutation as well as every fixed step. */
  sync(): void {
    const s = this.mission.snapshot();
    for (const a of s.actors) {
      let p = this.players.get(a.id)!;
      if (p.nodeId !== a.nodeId) {
        const origin = chamberOrigin(a.nodeId, missionCatalog.nodes);
        p = {
          ...p,
          nodeId: a.nodeId,
          epoch: p.epoch + 1,
          position: { ...origin, z: 2 },
          input: null,
        };
        this.queues.get(a.id)!.clear();
      }
      const carrying = s.cargo.some((c) => c.owner === a.id && c.custody === 'carried');
      const animation =
        a.status !== 'Active'
          ? 'Incapacitated'
          : s.capture.primary === a.id || s.channels.some((c) => c.actorId === a.id)
            ? 'Capturing'
            : carrying
              ? 'Carrying'
              : ['Capturing', 'Carrying', 'Incapacitated'].includes(p.animation)
                ? 'Idle'
                : p.animation;
      this.players.set(a.id, { ...p, connected: a.connected, animation });
    }
    for (const cargo of s.cargo) {
      const previous = this.artifacts.get(cargo.id),
        owner = cargo.owner && this.players.get(cargo.owner);
      const origin = chamberOrigin(cargo.nodeId, missionCatalog.nodes);
      // Dropped cargo keeps the authoritative owner's last pose, including disconnect drops.
      const dropped = previous?.owner && !cargo.owner && cargo.custody === 'world';
      const position = owner
        ? { ...owner.position, y: 0.9 }
        : dropped
          ? { ...previous.position, y: 0 }
          : previous && previous.custody === 'world' && cargo.custody === 'world'
            ? previous.position
            : { ...origin, z: 1 };
      const version = previous
        ? previous.version +
          Number(previous.owner !== cargo.owner || previous.custody !== cargo.custody)
        : 0;
      this.artifacts.set(cargo.id, {
        id: cargo.id,
        position,
        owner: cargo.owner,
        custody: cargo.custody,
        version,
      });
    }
  }
  step(dt: number): void {
    this.tick++;
    this.time += dt;
    this.sync();
    const s = this.mission.snapshot();
    if (!['Exploring', 'Extraction'].includes(s.phase) || s.manifest) return;
    for (const [id, player] of this.players) {
      const queue = this.queues.get(id)!;
      const nextSequence = Math.min(...queue.keys());
      const input = queue.get(nextSequence);
      if (input) queue.delete(nextSequence);
      const command = input ?? {
        ...neutralInput(player.acknowledgedInput),
        yaw: player.yaw,
        pitch: player.pitch,
      };
      const moved = predictMovement(
        player,
        command,
        this.tuning,
        chamberOrigin(player.nodeId, missionCatalog.nodes),
        this.doors.get(player.nodeId),
      );
      this.players.set(id, {
        ...moved,
        acknowledgedInput: input?.sequence ?? player.acknowledgedInput,
      });
    }
    const context: AnomalyContext = {
      difficulty: s.difficulty,
      players: s.actors.length,
      progress: s.objectives.length
        ? s.objectives.filter((o) => o.state === 'Satisfied').length / s.objectives.length
        : 0,
    };
    for (const item of s.cargo)
      if (item.custody === 'carried')
        this.anomaly.signal(
          item.kind === 'artifact' ? 'artifactCollected' : 'ghostCaptured',
          item.id,
          context,
        );
    const ghost = [...this.ghosts.ghosts.values()][0];
    if (ghost && ghost.state !== 'Dormant') this.anomaly.signal('ghostAwakened', ghost.id, context);
    this.anomaly.step(dt, context);
    // Reservation is the mission's authoritative anchor; the AI cannot walk out during a valid channel.
    if (!s.capture.primary && !s.cargo.some((c) => c.kind === 'spirit')) this.ghosts.step(dt);
    this.sync();
  }
  snapshot(): NetworkWorld {
    const s = this.mission.snapshot();
    return {
      tick: this.tick,
      time: this.time,
      players: Object.fromEntries(this.players),
      artifacts: Object.fromEntries(this.artifacts),
      doors: Object.fromEntries(this.doors),
      ghosts: Object.fromEntries(
        this.ghosts.snapshot().map((g) => [
          g.id,
          {
            id: g.id,
            position: { ...g.position, y: 0 },
            yaw: g.heading,
            pitch: 0,
            state: s.cargo.some((c) => c.kind === 'spirit') ? 'Captured' : g.state,
            coherence: s.capture.progress.coherence,
          },
        ]),
      ),
      inventories: Object.fromEntries(
        s.actors.map((a) => [
          a.id,
          {
            equipment: this.kits.get(a.id) ?? [],
            cargo: s.cargo
              .filter((c) => c.owner === a.id && c.custody === 'carried')
              .map((c) => c.id),
            battery: a.battery,
            tokens: a.tokens,
          },
        ]),
      ),
      anomaly: this.anomaly.snapshot(),
      effects: this.anomaly.snapshot().events,
      ghostEffects: [...this.ghosts.effects.values()].map((e) => ({
        ...e,
        position: { ...e.position },
      })),
      ghostEvents: this.ghosts.events.map((e) => ({ ...e })),
    };
  }
  dispose(): void {
    this.ghosts.dispose();
    this.anomaly.dispose();
    this.players.clear();
    this.queues.clear();
    this.doors.clear();
    this.artifacts.clear();
    this.lastDoor.clear();
    this.damage.clear();
    this.kits.clear();
  }
}
