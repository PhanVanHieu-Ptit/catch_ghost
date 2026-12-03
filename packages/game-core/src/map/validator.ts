import {
  AppError,
  type GeneratedMap,
  type MapKit,
  type MapValidationIssue,
  type MapValidationReport,
} from '@da-hanh/shared';
import {
  buildMapColliders,
  distance,
  doorPosition,
  segmentBlocked,
  SIDES,
  SIDE_STEPS,
  worldPosition,
  worldSide,
} from './geometry.js';
import { buildNavigation, findNavigationPath } from './navigation.js';
import { MAP_ALGORITHM_VERSION, mapHash } from './seed.js';

const unique = (ids: readonly string[]) => new Set(ids).size === ids.length;
const finitePositive = (v: number) => Number.isFinite(v) && v > 0;
/** Reject impossible/unsupported authoring instead of silently repairing content. */
export function validateMapKit(kit: MapKit): void {
  const fail = (reason: string): never => {
    throw new AppError('INVALID_MAP_KIT', reason);
  };
  const t = kit.tuning;
  if (
    !kit.id ||
    !kit.version ||
    ![
      kit.cellSize,
      kit.wallThickness,
      kit.wallHeight,
      t.agentRadius,
      t.agentHeight,
      t.cargoWidth,
      t.clearance,
      t.spawnSafeRadius,
    ].every(finitePositive) ||
    kit.wallThickness >= kit.cellSize / 4 ||
    kit.wallHeight < t.agentHeight
  )
    fail('Invalid map dimensions');
  if (
    ![
      t.maxAttempts,
      t.minimumLoops,
      t.minimumExtractionHops,
      t.lootMin,
      t.lootMax,
      t.ghostCount,
      t.eventCount,
    ].every((v) => Number.isInteger(v) && v >= 0 && v <= 100) ||
    t.maxAttempts < 1 ||
    t.minimumExtractionHops < 1 ||
    t.lootMin > t.lootMax ||
    !Number.isFinite(t.eventStartSeconds) ||
    t.eventStartSeconds < 0 ||
    !Number.isFinite(t.eventEndSeconds) ||
    t.eventEndSeconds < t.eventStartSeconds
  )
    fail('Invalid map tuning');
  if (
    kit.requiredAreas.length < 2 ||
    kit.requiredAreas.length > 64 ||
    !unique(kit.requiredAreas) ||
    !kit.requiredAreas.includes(kit.entryArea) ||
    !kit.requiredAreas.includes(kit.extractionArea) ||
    kit.entryArea === kit.extractionArea ||
    t.minimumExtractionHops >= kit.requiredAreas.length
  )
    fail('Invalid required areas');
  if (
    !unique(kit.rooms.map((r) => r.id)) ||
    [kit.lootTable, kit.ghostTable, kit.eventTable].some(
      (table) => !table.length || !unique(table) || table.some((id) => !id),
    )
  )
    fail('Duplicate or empty content IDs');
  for (const area of kit.requiredAreas)
    if (!kit.rooms.some((r) => r.area === area)) fail(`Missing room area: ${area}`);
  for (const r of kit.rooms) {
    if (
      !r.id ||
      !r.area ||
      r.size.x !== kit.cellSize ||
      r.size.z !== kit.cellSize ||
      !r.rotations.length ||
      !unique(r.rotations.map(String)) ||
      r.rotations.some((v) => !Number.isInteger(v) || v < 0 || v > 3)
    )
      fail(`Unsupported room footprint/rotation: ${r.id}`);
    if (
      !unique(r.doors.map((d) => d.id)) ||
      !unique(r.doors.map((d) => d.side)) ||
      r.doors.some(
        (d) =>
          !d.id ||
          !d.profile ||
          !SIDES.includes(d.side) ||
          !Number.isFinite(d.offset) ||
          !finitePositive(d.width) ||
          !finitePositive(d.height) ||
          Math.abs(d.offset) + d.width / 2 > kit.cellSize / 2 - kit.wallThickness ||
          d.height > kit.wallHeight,
      )
    )
      fail(`Invalid doors: ${r.id}`);
    if (
      !unique(r.spawns.map((s) => s.id)) ||
      r.spawns.some(
        (s) =>
          !s.id ||
          !['player', 'loot', 'ghost', 'extraction', 'event'].includes(s.kind) ||
          !finitePositive(s.radius) ||
          !Number.isFinite(s.position.x) ||
          !Number.isFinite(s.position.z) ||
          Math.abs(s.position.x) + s.radius > kit.cellSize / 2 - kit.wallThickness ||
          Math.abs(s.position.z) + s.radius > kit.cellSize / 2 - kit.wallThickness,
      )
    )
      fail(`Invalid sockets: ${r.id}`);
    if (r.area === kit.entryArea && !r.spawns.some((s) => s.kind === 'player'))
      fail(`Missing entry socket: ${r.id}`);
    if (r.area === kit.extractionArea && !r.spawns.some((s) => s.kind === 'extraction'))
      fail(`Missing extraction socket: ${r.id}`);
    if (
      !unique(r.obstacles.map((o) => o.id)) ||
      r.obstacles.some(
        (o) =>
          !o.id ||
          ![o.size.x, o.size.y, o.size.z].every(finitePositive) ||
          !Number.isFinite(o.position.x) ||
          !Number.isFinite(o.position.z) ||
          o.size.y > kit.wallHeight ||
          Math.abs(o.position.x) + o.size.x / 2 > kit.cellSize / 2 - kit.wallThickness ||
          Math.abs(o.position.z) + o.size.z / 2 > kit.cellSize / 2 - kit.wallThickness,
      )
    )
      fail(`Invalid obstacles: ${r.id}`);
  }
}

export class MapValidator {
  constructor(private readonly kit: MapKit) {
    validateMapKit(kit);
  }
  validate(map: GeneratedMap): MapValidationReport {
    const kit = this.kit,
      t = kit.tuning;
    const issues: MapValidationIssue[] = [];
    const issue = (code: MapValidationIssue['code'], subject: string) => {
      issues.push({ code, subject });
    };
    if (
      map.seed.algorithmVersion !== MAP_ALGORITHM_VERSION ||
      map.seed.kitId !== kit.id ||
      map.seed.kitVersion !== kit.version ||
      !map.seed.value.trim() ||
      map.seed.value.length > 128
    )
      issue('metadata', 'seed');
    if (!unique(map.rooms.map((r) => r.id)) || map.rooms.length !== kit.requiredAreas.length)
      issue('room', 'count/ids');
    for (const area of kit.requiredAreas)
      if (map.rooms.filter((r) => r.area === area).length !== 1) issue('room', area);
    for (const r of map.rooms) {
      const def = kit.rooms.find((d) => d.id === r.definitionId);
      if (
        !def ||
        def.area !== r.area ||
        def.labelKey !== r.labelKey ||
        !def.rotations.includes(r.rotation) ||
        !Number.isFinite(r.position.x) ||
        !Number.isFinite(r.position.z) ||
        r.position.x % kit.cellSize !== 0 ||
        r.position.z % kit.cellSize !== 0
      )
        issue('room', r.id);
    }
    for (let i = 0; i < map.rooms.length; i++)
      for (const b of map.rooms.slice(i + 1)) {
        const a = map.rooms[i]!;
        if (
          Math.abs(a.position.x - b.position.x) < kit.cellSize - 1e-6 &&
          Math.abs(a.position.z - b.position.z) < kit.cellSize - 1e-6
        )
          issue('collision', `${a.id}/${b.id}`);
      }
    const used = new Set<string>();
    const roomEdges: { from: string; to: string; cost: number }[] = [];
    if (!unique(map.connections.map((c) => c.id))) issue('door', 'ids');
    for (const c of map.connections) {
      const a = map.rooms.find((r) => r.id === c.fromRoom),
        b = map.rooms.find((r) => r.id === c.toRoom);
      const da = kit.rooms.find((d) => d.id === a?.definitionId),
        db = kit.rooms.find((d) => d.id === b?.definitionId);
      const pa = da?.doors.find((d) => d.id === c.fromDoor),
        pb = db?.doors.find((d) => d.id === c.toDoor);
      if (!a || !b || !da || !db || !pa || !pb || a.id === b.id) {
        issue('door', c.id);
        continue;
      }
      const sa = worldSide(a, pa),
        sb = worldSide(b, pb),
        step = SIDE_STEPS[sa];
      if (
        SIDES[(SIDES.indexOf(sa) + 2) % 4] !== sb ||
        b.position.x - a.position.x !== step.x * kit.cellSize ||
        b.position.z - a.position.z !== step.z * kit.cellSize ||
        pa.profile !== pb.profile ||
        Math.abs(pa.width - pb.width) > 1e-6 ||
        Math.abs(pa.height - pb.height) > 1e-6 ||
        distance(doorPosition(a, da, pa), doorPosition(b, db, pb)) > 1e-6 ||
        Math.min(pa.width, pb.width) <
          Math.max(t.agentRadius * 2, t.cargoWidth) + 2 * t.clearance ||
        Math.min(pa.height, pb.height) < t.agentHeight + t.clearance
      )
        issue('door', c.id);
      for (const id of [`${a.id}/${pa.id}`, `${b.id}/${pb.id}`]) {
        if (used.has(id)) issue('door', id);
        used.add(id);
      }
      roomEdges.push({ from: a.id, to: b.id, cost: 1 });
    }
    const graph = {
      nodes: map.rooms.map((r) => ({ id: r.id, roomId: r.id, position: r.position })),
      edges: roomEdges,
    };
    for (const r of map.rooms)
      if (!findNavigationPath(graph, map.playerSpawn.roomId, r.id)) issue('connectivity', r.id);
    if (roomEdges.length - map.rooms.length + 1 < t.minimumLoops) issue('connectivity', 'loops');
    const exitPath = findNavigationPath(graph, map.playerSpawn.roomId, map.extraction.roomId);
    if (!exitPath || exitPath.length - 1 < t.minimumExtractionHops)
      issue('connectivity', 'critical-path');

    const expectedColliders = buildMapColliders(map, kit);
    if (!unique(expectedColliders.map((c) => c.id))) issue('collision', 'duplicate-collider');
    const obstacles = expectedColliders.filter((c) => c.kind === 'obstacle');
    for (let i = 0; i < obstacles.length; i++)
      for (const b of obstacles.slice(i + 1)) {
        const a = obstacles[i]!;
        if (
          ['x', 'y', 'z'].every((axis) => {
            const key = axis as 'x' | 'y' | 'z';
            return (
              Math.abs(a.position[key] - b.position[key]) < (a.size[key] + b.size[key]) / 2 - 1e-6
            );
          })
        )
          issue('collision', `${a.id}/${b.id}`);
      }
    if (JSON.stringify(expectedColliders) !== JSON.stringify(map.colliders))
      issue('collision', 'geometry-mismatch');
    // Lintels above standing height do not block a ground route.
    const blocking = expectedColliders.filter(
      (c) => c.kind !== 'floor' && c.position.y - c.size.y / 2 < t.agentHeight + t.clearance,
    );
    const expectedNav = buildNavigation(map, kit);
    if (JSON.stringify(expectedNav) !== JSON.stringify(map.navigation))
      issue('navigation', 'graph-mismatch');
    const allIds = [
      ...map.rooms.map((r) => r.id),
      ...map.connections.map((c) => c.id),
      ...[map.playerSpawn, ...map.loot, ...map.ghosts, ...map.events, map.extraction].map(
        (s) => s.id,
      ),
    ];
    if (!unique(allIds)) issue('navigation', 'duplicate-node');
    const sweepRadius = Math.max(t.agentRadius, t.cargoWidth / 2) + t.clearance;
    for (const edge of expectedNav.edges) {
      const a = expectedNav.nodes.find((n) => n.id === edge.from),
        b = expectedNav.nodes.find((n) => n.id === edge.to);
      if (
        !a ||
        !b ||
        !Number.isFinite(edge.cost) ||
        blocking.some((c) => segmentBlocked(a.position, b.position, c, sweepRadius))
      )
        issue('navigation', `${edge.from}/${edge.to}`);
    }
    const spawns = [map.playerSpawn, ...map.loot, ...map.ghosts, ...map.events, map.extraction];
    if (
      map.playerSpawn.kind !== 'player' ||
      map.rooms.find((r) => r.id === map.playerSpawn.roomId)?.area !== kit.entryArea ||
      map.extraction.kind !== 'extraction' ||
      map.rooms.find((r) => r.id === map.extraction.roomId)?.area !== kit.extractionArea
    )
      issue('spawn', 'entry/exit');
    for (const s of spawns) {
      const room = map.rooms.find((r) => r.id === s.roomId),
        def = kit.rooms.find((d) => d.id === room?.definitionId);
      const socket = def?.spawns.find((p) => `${s.roomId}/${p.id}` === s.id && s.kind === p.kind);
      if (
        !room ||
        !socket ||
        s.radius !== socket.radius ||
        !Number.isFinite(s.position.x) ||
        !Number.isFinite(s.position.z) ||
        distance(s.position, worldPosition(room, socket.position)) > 1e-6 ||
        blocking.some((c) => segmentBlocked(s.position, s.position, c, s.radius + t.clearance))
      )
        issue('spawn', s.id);
      if (!findNavigationPath(expectedNav, map.playerSpawn.id, s.id)) issue('navigation', s.id);
    }
    for (let i = 0; i < spawns.length; i++)
      for (const b of spawns.slice(i + 1)) {
        const a = spawns[i]!;
        if (distance(a.position, b.position) < a.radius + b.radius + t.clearance)
          issue('safety', `${a.id}/${b.id}`);
      }
    for (const s of [...map.ghosts, ...map.events])
      if (distance(s.position, map.playerSpawn.position) < t.spawnSafeRadius) issue('safety', s.id);
    if (
      map.loot.length < t.lootMin ||
      map.loot.length > t.lootMax ||
      map.ghosts.length !== t.ghostCount ||
      map.events.length !== t.eventCount
    )
      issue('content', 'counts');
    for (const s of map.loot)
      if (s.kind !== 'loot' || !kit.lootTable.includes(s.contentId)) issue('content', s.id);
    for (const s of map.ghosts)
      if (s.kind !== 'ghost' || !kit.ghostTable.includes(s.contentId)) issue('content', s.id);
    for (const s of map.events)
      if (
        s.kind !== 'event' ||
        !kit.eventTable.includes(s.contentId) ||
        !Number.isFinite(s.atSeconds) ||
        s.atSeconds < t.eventStartSeconds ||
        s.atSeconds > t.eventEndSeconds
      )
        issue('content', s.id);
    const { hash, ...payload } = map;
    if (
      map.layoutHash !==
        mapHash(
          JSON.stringify({ seed: map.seed, rooms: map.rooms, connections: map.connections }),
        ) ||
      hash !== mapHash(JSON.stringify(payload))
    )
      issue('metadata', 'hash');
    return { valid: issues.length === 0, issues };
  }
}
