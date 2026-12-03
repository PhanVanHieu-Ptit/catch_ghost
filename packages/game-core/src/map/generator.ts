import {
  AppError,
  type GeneratedMap,
  type MapKit,
  type MapPosition,
  type MapSeed,
  type PlacedSpawn,
  type RoomInstance,
  type MapValidationReport,
} from '@da-hanh/shared';
import {
  buildMapColliders,
  distance,
  doorPosition,
  SIDES,
  SIDE_STEPS,
  worldPosition,
  worldSide,
} from './geometry.js';
import { buildNavigation } from './navigation.js';
import { createMapSeed, MAP_ALGORITHM_VERSION, mapHash, MapRandom } from './seed.js';
import { MapValidator, validateMapKit } from './validator.js';

export class MapGenerationError extends AppError {
  constructor(
    readonly seed: MapSeed,
    readonly report: MapValidationReport,
  ) {
    super('MAP_GENERATION_FAILED', 'All candidates and deterministic fallback failed validation');
  }
}
interface Cell extends MapPosition {
  parent: number;
}
function candidate(kit: MapKit, seed: MapSeed, attempt: number, fallback: boolean): GeneratedMap {
  const rng = new MapRandom(seed, 'layout', fallback ? -1 : attempt);
  const cells: Cell[] = [{ x: 0, z: 0, parent: -1 }];
  const count = kit.requiredAreas.length;
  if (fallback) {
    const width = Math.ceil(Math.sqrt(count));
    for (let i = 1; i < count; i++)
      cells.push({ x: i % width, z: Math.floor(i / width), parent: i % width ? i - 1 : i - width });
  } else {
    while (cells.length < count) {
      const frontier = cells
        .flatMap((cell, parent) =>
          SIDES.map((side) => ({
            x: cell.x + SIDE_STEPS[side].x,
            z: cell.z + SIDE_STEPS[side].z,
            parent,
          })),
        )
        .filter((c) => !cells.some((other) => other.x === c.x && other.z === c.z));
      cells.push(rng.pick(frontier));
    }
  }
  const pairs: [number, number][] = cells.flatMap((c, i) =>
    c.parent < 0 ? [] : [[c.parent, i] as [number, number]],
  );
  const extra: [number, number][] = [];
  for (let a = 0; a < count; a++)
    for (let b = a + 1; b < count; b++) {
      if (distance(cells[a]!, cells[b]!) === 1 && !pairs.some(([x, y]) => x === a && y === b))
        extra.push([a, b]);
    }
  // Author portals only connect occupied adjacent cells. The spanning tree is never removed.
  pairs.push(
    ...(fallback
      ? extra
      : rng.shuffle(extra).filter((_, i) => i < kit.tuning.minimumLoops || rng.next() < 0.25)),
  );
  const hops = new Map([[0, 0]]),
    queue = [0];
  for (const a of queue)
    for (const [x, y] of pairs) {
      const b = x === a ? y : y === a ? x : -1;
      if (b >= 0 && !hops.has(b)) {
        hops.set(b, hops.get(a)! + 1);
        queue.push(b);
      }
    }
  const furthest = Math.max(...hops.values());
  const exitIndex = rng.pick([...hops].filter(([, h]) => h === furthest).map(([i]) => i));
  const remainingAreas = rng.shuffle(
    kit.requiredAreas.filter((a) => a !== kit.entryArea && a !== kit.extractionArea),
  );
  const rooms: RoomInstance[] = cells.map((cell, i) => {
    const area =
      i === 0 ? kit.entryArea : i === exitIndex ? kit.extractionArea : remainingAreas.shift()!;
    const def = rng.pick(kit.rooms.filter((d) => d.area === area));
    return {
      id: `room-${i}`,
      definitionId: def.id,
      area,
      labelKey: def.labelKey,
      position: { x: cell.x * kit.cellSize, z: cell.z * kit.cellSize },
      rotation: rng.pick(def.rotations),
    };
  });
  const connections = pairs.flatMap(([a, b], i) => {
    const ra = rooms[a]!,
      rb = rooms[b]!;
    const da = kit.rooms.find((d) => d.id === ra.definitionId)!,
      db = kit.rooms.find((d) => d.id === rb.definitionId)!;
    for (const doorA of da.doors)
      for (const doorB of db.doors) {
        const sideA = worldSide(ra, doorA),
          sideB = worldSide(rb, doorB);
        const step = SIDE_STEPS[sideA];
        if (
          SIDES[(SIDES.indexOf(sideA) + 2) % 4] === sideB &&
          rb.position.x - ra.position.x === step.x * kit.cellSize &&
          rb.position.z - ra.position.z === step.z * kit.cellSize &&
          doorA.profile === doorB.profile &&
          distance(doorPosition(ra, da, doorA), doorPosition(rb, db, doorB)) < 1e-6
        )
          return [
            {
              id: `door-${i}`,
              fromRoom: ra.id,
              fromDoor: doorA.id,
              toRoom: rb.id,
              toDoor: doorB.id,
            },
          ];
      }
    return [];
  });
  const sockets = rooms.flatMap((room) =>
    kit.rooms
      .find((d) => d.id === room.definitionId)!
      .spawns.map((s) => ({
        ...s,
        id: `${room.id}/${s.id}`,
        roomId: room.id,
        position: worldPosition(room, s.position),
      })),
  );
  const playerSpawn = rng.pick(
    sockets.filter((s) => s.kind === 'player' && s.roomId === rooms[0]!.id),
  );
  const extractionSocket = rng.pick(
    sockets.filter((s) => s.kind === 'extraction' && s.roomId === rooms[exitIndex]!.id),
  );
  const reserved: PlacedSpawn[] = [playerSpawn, extractionSocket];
  const select = (kind: PlacedSpawn['kind'], amount: number, random: MapRandom) => {
    const selected: PlacedSpawn[] = [];
    for (const s of random.shuffle(sockets.filter((s) => s.kind === kind))) {
      if (selected.length === amount) break;
      if (
        reserved.some(
          (p) => distance(p.position, s.position) < p.radius + s.radius + kit.tuning.clearance,
        )
      )
        continue;
      if (
        (kind === 'ghost' || kind === 'event') &&
        (distance(s.position, playerSpawn.position) < kit.tuning.spawnSafeRadius ||
          distance(s.position, extractionSocket.position) <
            s.radius + extractionSocket.radius + kit.tuning.clearance)
      )
        continue;
      selected.push(s);
      reserved.push(s);
    }
    return selected;
  };
  const lootRng = new MapRandom(seed, 'loot', attempt),
    ghostRng = new MapRandom(seed, 'ghost', attempt),
    eventRng = new MapRandom(seed, 'ambient', attempt);
  const lootCount =
    kit.tuning.lootMin + Math.floor(lootRng.next() * (kit.tuning.lootMax - kit.tuning.lootMin + 1));
  const loot = select('loot', lootCount, lootRng).map((s) => ({
    ...s,
    kind: 'loot' as const,
    contentId: lootRng.pick(kit.lootTable),
  }));
  const ghosts = select('ghost', kit.tuning.ghostCount, ghostRng).map((s) => ({
    ...s,
    kind: 'ghost' as const,
    contentId: ghostRng.pick(kit.ghostTable),
  }));
  const events = select('event', kit.tuning.eventCount, eventRng)
    .map((s) => ({
      ...s,
      kind: 'event' as const,
      contentId: eventRng.pick(kit.eventTable),
      atSeconds:
        kit.tuning.eventStartSeconds +
        eventRng.next() * (kit.tuning.eventEndSeconds - kit.tuning.eventStartSeconds),
    }))
    .sort((a, b) => a.atSeconds - b.atSeconds || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const base = {
    seed,
    attempt,
    fallback,
    rooms,
    connections,
    playerSpawn,
    loot,
    ghosts,
    events,
    extraction: { ...extractionSocket, kind: 'extraction' as const },
  };
  const layoutHash = mapHash(JSON.stringify({ seed, rooms, connections }));
  const data = {
    ...base,
    navigation: buildNavigation(base, kit),
    colliders: buildMapColliders(base, kit),
    layoutHash,
  };
  return { ...data, hash: mapHash(JSON.stringify(data)) };
}
/** Bounded deterministic attempts, then a compact fixed-grid fallback using the same kit. */
export function generateMap(kit: MapKit, input: string | MapSeed): GeneratedMap {
  validateMapKit(kit);
  const descriptor = typeof input === 'string' ? createMapSeed(input, kit) : input;
  const seed = createMapSeed(descriptor.value, kit);
  if (
    descriptor.algorithmVersion !== MAP_ALGORITHM_VERSION ||
    descriptor.kitId !== kit.id ||
    descriptor.kitVersion !== kit.version
  )
    throw new AppError(
      'MAP_VERSION_MISMATCH',
      'Seed algorithm/content version does not match the kit',
    );
  const validator = new MapValidator(kit);
  for (let i = 0; i < kit.tuning.maxAttempts; i++) {
    const map = candidate(kit, seed, i, false);
    if (validator.validate(map).valid) return map;
  }
  const fallback = candidate(kit, seed, kit.tuning.maxAttempts, true);
  const report = validator.validate(fallback);
  if (!report.valid) throw new MapGenerationError(seed, report);
  return fallback;
}
