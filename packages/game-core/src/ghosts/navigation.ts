import type {
  GhostNavigationOptions,
  MapPosition,
  NavigationGraph,
  NavigationNode,
} from '@da-hanh/shared';
import { findNavigationPath } from '../map/navigation.js';
export const ghostDistance = (a: MapPosition, b: MapPosition): number =>
  Math.hypot(a.x - b.x, a.z - b.z);
/** Dynamic obstacles are checked when planning AND before every movement segment. No warp fallback. */
export class NavigationSystem {
  private readonly nodes: ReadonlyMap<string, NavigationNode>;
  constructor(readonly options: GhostNavigationOptions) {
    this.nodes = new Map(options.graph.nodes.map((node) => [node.id, node]));
  }
  route(from: MapPosition, to: MapPosition): readonly MapPosition[] | null {
    if (this.options.segmentClear(from, to)) return [{ ...to }];
    let startId = '__ghost_start',
      endId = '__ghost_end';
    while (this.nodes.has(startId)) startId += '_';
    while (this.nodes.has(endId)) endId += '_';
    const edges = this.options.graph.edges.filter((e) => {
      const a = this.nodes.get(e.from),
        b = this.nodes.get(e.to);
      return a && b && this.options.segmentClear(a.position, b.position);
    });
    for (const node of this.nodes.values()) {
      if (this.options.segmentClear(from, node.position))
        edges.push({ from: startId, to: node.id, cost: ghostDistance(from, node.position) });
      if (this.options.segmentClear(node.position, to))
        edges.push({ from: node.id, to: endId, cost: ghostDistance(node.position, to) });
    }
    // One multi-source shortest-path query, rather than one search per start/end pair.
    const graph: NavigationGraph = {
      nodes: [
        ...this.options.graph.nodes,
        { id: startId, roomId: '', position: from },
        { id: endId, roomId: '', position: to },
      ],
      edges,
    };
    const ids = findNavigationPath(graph, startId, endId);
    return ids
      ? [...ids.slice(1, -1).map((id) => ({ ...this.nodes.get(id)!.position })), { ...to }]
      : null;
  }
  move(
    from: MapPosition,
    path: readonly MapPosition[],
    distance: number,
  ): { position: MapPosition; path: readonly MapPosition[]; blocked: boolean } {
    let position = { ...from },
      remaining = distance;
    const points = [...path];
    while (points.length && remaining > 1e-9) {
      const next = points[0]!,
        length = ghostDistance(position, next);
      if (!this.options.segmentClear(position, next)) return { position, path: [], blocked: true };
      if (length <= remaining) {
        position = { ...next };
        points.shift();
        remaining -= length;
      } else {
        const ratio = remaining / length;
        position = {
          x: position.x + (next.x - position.x) * ratio,
          z: position.z + (next.z - position.z) * ratio,
        };
        remaining = 0;
      }
    }
    return { position, path: points, blocked: false };
  }
}
/** Breadth first topology query. Closed portals are omitted by the authority adapter. */
export function roomPortalHops(
  connections: readonly { fromRoom: string; toRoom: string }[],
  from: string,
  to: string,
): number | null {
  const queue = [{ id: from, hops: 0 }],
    seen = new Set([from]);
  for (let i = 0; i < queue.length; i++) {
    const node = queue[i]!;
    if (node.id === to) return node.hops;
    for (const c of connections) {
      const next = c.fromRoom === node.id ? c.toRoom : c.toRoom === node.id ? c.fromRoom : null;
      if (next && !seen.has(next)) {
        seen.add(next);
        queue.push({ id: next, hops: node.hops + 1 });
      }
    }
  }
  return null;
}
