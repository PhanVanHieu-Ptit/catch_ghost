import type {
  DoorConnector,
  DoorSide,
  GeneratedMap,
  MapCollider,
  MapKit,
  MapPosition,
  RoomDefinition,
  RoomInstance,
} from '@da-hanh/shared';

export const SIDES: readonly DoorSide[] = ['north', 'east', 'south', 'west'];
export const SIDE_STEPS: Readonly<Record<DoorSide, MapPosition>> = {
  north: { x: 0, z: -1 },
  east: { x: 1, z: 0 },
  south: { x: 0, z: 1 },
  west: { x: -1, z: 0 },
};
export function rotate(p: MapPosition, turns: number): MapPosition {
  switch (turns) {
    case 1:
      return { x: -p.z, z: p.x };
    case 2:
      return { x: -p.x, z: -p.z };
    case 3:
      return { x: p.z, z: -p.x };
    default:
      return { x: p.x, z: p.z };
  }
}
export function worldPosition(room: RoomInstance, local: MapPosition): MapPosition {
  const p = rotate(local, room.rotation);
  return { x: p.x + room.position.x, z: p.z + room.position.z };
}
export function worldSide(room: RoomInstance, door: DoorConnector): DoorSide {
  return SIDES[(SIDES.indexOf(door.side) + room.rotation) % 4]!;
}
export function doorPosition(
  room: RoomInstance,
  def: RoomDefinition,
  door: DoorConnector,
): MapPosition {
  const p =
    door.side === 'north'
      ? { x: door.offset, z: -def.size.z / 2 }
      : door.side === 'south'
        ? { x: door.offset, z: def.size.z / 2 }
        : door.side === 'east'
          ? { x: def.size.x / 2, z: door.offset }
          : { x: -def.size.x / 2, z: door.offset };
  return worldPosition(room, p);
}
export function distance(a: MapPosition, b: MapPosition): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}
/** Segment vs expanded AABB (a swept axis-aligned actor/cargo footprint). */
export function segmentBlocked(
  a: MapPosition,
  b: MapPosition,
  box: MapCollider,
  radius: number,
): boolean {
  let low = 0,
    high = 1;
  for (const axis of ['x', 'z'] as const) {
    const min = box.position[axis] - box.size[axis] / 2 - radius;
    const max = box.position[axis] + box.size[axis] / 2 + radius;
    const delta = b[axis] - a[axis];
    if (Math.abs(delta) < 1e-10) {
      if (a[axis] < min || a[axis] > max) return false;
    } else {
      const t1 = (min - a[axis]) / delta,
        t2 = (max - a[axis]) / delta;
      low = Math.max(low, Math.min(t1, t2));
      high = Math.min(high, Math.max(t1, t2));
      if (low > high) return false;
    }
  }
  return true;
}
/** Renderer and Rapier adapter consume exactly the geometry checked by the validator. */
export function buildMapColliders(
  map: Pick<GeneratedMap, 'rooms' | 'connections'>,
  kit: MapKit,
): MapCollider[] {
  const output: MapCollider[] = [];
  for (const room of map.rooms) {
    const def = kit.rooms.find((d) => d.id === room.definitionId);
    if (!def) continue;
    const t = kit.wallThickness,
      half = kit.cellSize / 2;
    const box = (
      id: string,
      kind: MapCollider['kind'],
      p: MapPosition,
      x: number,
      y: number,
      z: number,
      elevation: number,
    ) => {
      const position = worldPosition(room, p);
      output.push({
        id: `${room.id}/${id}`,
        roomId: room.id,
        kind,
        position: { ...position, y: elevation },
        size: { x: room.rotation % 2 ? z : x, y, z: room.rotation % 2 ? x : z },
      });
    };
    box('floor', 'floor', { x: 0, z: 0 }, kit.cellSize, 0.2, kit.cellSize, -0.1);
    for (const side of SIDES) {
      const used = def.doors.find(
        (d) =>
          d.side === side &&
          map.connections.some(
            (c) =>
              (c.fromRoom === room.id && c.fromDoor === d.id) ||
              (c.toRoom === room.id && c.toDoor === d.id),
          ),
      );
      const spans = used
        ? [
            [-half + t, used.offset - used.width / 2],
            [used.offset + used.width / 2, half - t],
          ]
        : [[-half + t, half - t]];
      spans.forEach(([start, end], i) => {
        if (start === undefined || end === undefined || end <= start) return;
        const horizontal = side === 'north' || side === 'south';
        const boundary = (side === 'north' || side === 'west' ? -1 : 1) * (half - t / 2);
        box(
          `${side}-${i}`,
          'wall',
          horizontal
            ? { x: (start + end) / 2, z: boundary }
            : { x: boundary, z: (start + end) / 2 },
          horizontal ? end - start : t,
          kit.wallHeight,
          horizontal ? t : end - start,
          kit.wallHeight / 2,
        );
      });
      if (used && used.height < kit.wallHeight) {
        const horizontal = side === 'north' || side === 'south';
        const boundary = (side === 'north' || side === 'west' ? -1 : 1) * (half - t / 2);
        box(
          `${side}-lintel`,
          'wall',
          horizontal ? { x: used.offset, z: boundary } : { x: boundary, z: used.offset },
          horizontal ? used.width : t,
          kit.wallHeight - used.height,
          horizontal ? t : used.width,
          (kit.wallHeight + used.height) / 2,
        );
      }
    }
    for (const obstacle of def.obstacles)
      box(
        obstacle.id,
        'obstacle',
        obstacle.position,
        obstacle.size.x,
        obstacle.size.y,
        obstacle.size.z,
        obstacle.size.y / 2,
      );
  }
  return output;
}
