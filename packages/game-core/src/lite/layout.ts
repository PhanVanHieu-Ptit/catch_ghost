import type { LiteConfig, LiteLoot, MapPosition, NavigationGraph } from '@da-hanh/shared';
import { ArtifactRandom } from '../artifacts/registry.js';

/** Slab sweep used to bake navigation from the same authored boxes as the physics adapter. */
export function liteSegmentBlocked(
  config: LiteConfig,
  a: MapPosition,
  b: MapPosition,
  radius = 0,
): boolean {
  return config.map.boxes
    .filter((box) => box.kind !== 'door')
    .some((box) => {
      let lo = 0,
        hi = 1;
      for (const [axis, i] of [
        ['x', 0],
        ['z', 2],
      ] as const) {
        const min = box.position[i] - box.size[i] / 2 - radius;
        const max = box.position[i] + box.size[i] / 2 + radius;
        const delta = b[axis] - a[axis];
        if (Math.abs(delta) < 1e-9) {
          if (a[axis] < min || a[axis] > max) return false;
        } else {
          const near = (min - a[axis]) / delta,
            far = (max - a[axis]) / delta;
          lo = Math.max(lo, Math.min(near, far));
          hi = Math.min(hi, Math.max(near, far));
        }
      }
      return lo <= hi;
    });
}

export function createLiteLayout(config: LiteConfig, seed: string) {
  const rng = new ArtifactRandom(`${config.version}/${seed}`);
  const shuffle = <T>(items: readonly T[]): T[] => {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(rng.next() * (i + 1));
      [result[i], result[j]] = [result[j]!, result[i]!];
    }
    return result;
  };
  // One onboarding find stays in the entry. Five sockets and contents vary; two of every type.
  const sockets = [
    config.map.lootSockets[0]!,
    ...shuffle(config.map.lootSockets.slice(1)).slice(0, 5),
  ];
  const definitions = [
    config.artifacts[0]!,
    ...shuffle([...config.artifacts.slice(1), ...config.artifacts]),
  ];
  const loot: LiteLoot[] = sockets.map((p, i) => ({
    ...definitions[i]!,
    id: `loot.${i}`,
    position: { x: p[0], y: p[1], z: p[2] },
    custody: 'world',
  }));
  const { min, max, spacing } = config.map.navigation;
  const nodes: NavigationGraph['nodes'][number][] = [];
  const edges: NavigationGraph['edges'][number][] = [];
  for (let x = min[0]; x <= max[0]; x += spacing)
    for (let z = min[1]; z <= max[1]; z += spacing) {
      const position = { x, z };
      if (!liteSegmentBlocked(config, position, position, config.enemy.radius))
        nodes.push({ id: `nav.${x}.${z}`, roomId: 'archive', position });
    }
  for (let i = 0; i < nodes.length; i++)
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i]!,
        b = nodes[j]!;
      const distance = Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z);
      if (
        distance <= spacing * 1.01 &&
        !liteSegmentBlocked(config, a.position, b.position, config.enemy.radius)
      )
        edges.push({ from: a.id, to: b.id, cost: distance });
    }
  const ghostSockets = shuffle(config.map.ghostSockets).map((p, i) => {
    const node = { id: `spawn.${i}`, roomId: 'archive', position: { x: p[0], z: p[1] } };
    for (const n of nodes) {
      const distance = Math.hypot(n.position.x - p[0], n.position.z - p[1]);
      if (
        distance <= spacing * 1.5 &&
        !liteSegmentBlocked(config, node.position, n.position, config.enemy.radius)
      )
        edges.push({ from: node.id, to: n.id, cost: distance });
    }
    nodes.push(node);
    return node.id;
  });
  const doors = config.map.boxes.filter((b) => b.kind === 'door');
  const initiallyOpen = doors[Math.floor(rng.next() * doors.length)]?.id ?? '';
  return { loot, graph: { nodes, edges } as NavigationGraph, ghostSockets, initiallyOpen };
}
