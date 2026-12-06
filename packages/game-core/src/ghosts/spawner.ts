import type {
  GhostInstance,
  GhostSpawnRequest,
  GhostWorld,
  NavigationGraph,
} from '@da-hanh/shared';
import type { GhostRegistry } from './registry.js';
import { ghostDistance } from './navigation.js';
/** Only authored nav sockets, outside player safety radius AND current LOS. Captured IDs never respawn. */
export class GhostSpawner {
  private readonly used = new Set<string>();
  constructor(
    private readonly registry: GhostRegistry,
    private readonly graph: NavigationGraph,
    private readonly world: GhostWorld,
  ) {}
  spawn(
    request: GhostSpawnRequest,
    existing: readonly GhostInstance[],
    now: number,
  ): GhostInstance | null {
    this.registry.require(request.definitionId);
    const tuning = this.registry.catalog.tuning,
      node = this.graph.nodes.find((n) => n.id === request.nodeId);
    if (
      !Number.isFinite(now) ||
      now < 0 ||
      !request.id ||
      this.used.has(request.id) ||
      !node ||
      existing.some((g) => g.id === request.id) ||
      existing.filter((g) => g.state !== 'Captured').length >= tuning.activeLimit
    )
      return null;
    if (
      !this.world.segmentClear(node.position, node.position) ||
      existing.some((g) => g.state !== 'Captured' && ghostDistance(g.position, node.position) < 1)
    )
      return null;
    if (
      this.world
        .actors()
        .some(
          (a) =>
            a.active &&
            (ghostDistance(a.position, node.position) < tuning.spawnDistance ||
              this.world.lineOfSight(a.position, node.position)),
        )
    )
      return null;
    this.used.add(request.id);
    return {
      id: request.id,
      definitionId: request.definitionId,
      origin: { ...node.position },
      position: { ...node.position },
      roomId: node.roomId,
      heading: 0,
      state: 'Dormant',
      stateSince: now,
      reason: 'spawn-warning',
      perception: { target: null, stimulus: null },
      coherence: 0,
      nextThink: now,
      thinkCount: 0,
      updateInterval: tuning.dormantInterval,
      path: [],
    };
  }
  dispose(): void {
    this.used.clear();
  }
}
