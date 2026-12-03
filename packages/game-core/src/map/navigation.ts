import type { GeneratedMap, MapKit, NavigationGraph, NavigationNode } from '@da-hanh/shared';
import { distance, doorPosition } from './geometry.js';

export function buildNavigation(
  map: Omit<GeneratedMap, 'navigation' | 'colliders' | 'hash' | 'layoutHash'>,
  kit: MapKit,
): NavigationGraph {
  const nodes: NavigationNode[] = map.rooms.map((r) => ({
    id: r.id,
    roomId: r.id,
    position: r.position,
  }));
  const edges: { from: string; to: string; cost: number }[] = [];
  const connect = (from: NavigationNode, to: NavigationNode) =>
    edges.push({ from: from.id, to: to.id, cost: distance(from.position, to.position) });
  for (const c of map.connections) {
    const a = map.rooms.find((r) => r.id === c.fromRoom),
      b = map.rooms.find((r) => r.id === c.toRoom);
    const def = kit.rooms.find((d) => d.id === a?.definitionId),
      door = def?.doors.find((d) => d.id === c.fromDoor);
    if (!a || !b || !def || !door) continue;
    const node = { id: c.id, roomId: a.id, position: doorPosition(a, def, door) };
    nodes.push(node);
    connect(
      nodes.find((n) => n.id === a.id)!,
      node,
    );
    connect(
      node,
      nodes.find((n) => n.id === b.id)!,
    );
  }
  for (const spawn of [
    map.playerSpawn,
    ...map.loot,
    ...map.ghosts,
    ...map.events,
    map.extraction,
  ]) {
    const node = { id: spawn.id, roomId: spawn.roomId, position: spawn.position };
    nodes.push(node);
    const center = nodes.find((n) => n.id === spawn.roomId);
    if (center) connect(center, node);
  }
  return { nodes, edges };
}
/** Undirected Dijkstra; returns a shortest route, or null for absent/unreachable nodes. */
export function findNavigationPath(
  graph: NavigationGraph,
  from: string,
  to: string,
): string[] | null {
  const pending = new Set(graph.nodes.map((n) => n.id));
  if (!pending.has(from) || !pending.has(to)) return null;
  const costs = new Map([[from, 0]]),
    previous = new Map<string, string>();
  while (pending.size) {
    let current: string | undefined,
      best = Infinity;
    for (const id of pending) {
      const cost = costs.get(id) ?? Infinity;
      if (cost < best) {
        best = cost;
        current = id;
      }
    }
    if (current === undefined) break;
    if (current === to) {
      const path = [to];
      while (previous.has(path[0]!)) path.unshift(previous.get(path[0]!)!);
      return path;
    }
    pending.delete(current);
    for (const e of graph.edges) {
      const next = e.from === current ? e.to : e.to === current ? e.from : undefined;
      if (
        next &&
        pending.has(next) &&
        Number.isFinite(e.cost) &&
        e.cost >= 0 &&
        best + e.cost < (costs.get(next) ?? Infinity)
      ) {
        costs.set(next, best + e.cost);
        previous.set(next, current);
      }
    }
  }
  return null;
}
