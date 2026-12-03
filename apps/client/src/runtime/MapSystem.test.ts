import { describe, expect, it } from 'vitest';
import { stationZeroKit, parseMapKit } from '@da-hanh/content';
import {
  generateMap,
  createMapSeed,
  MapGenerationError,
  MapValidator,
  findNavigationPath,
  validateMapKit,
} from '@da-hanh/game-core';
import type { GeneratedMap, MapKit, MapIssueCode } from '@da-hanh/shared';

const kit = stationZeroKit;
const validator = new MapValidator(kit);
function rejects(map: GeneratedMap, code: MapIssueCode) {
  const report = validator.validate(map);
  expect(report.valid).toBe(false);
  expect(
    report.issues.some((i) => i.code === code),
    JSON.stringify(report),
  ).toBe(true);
}

describe('Station Zero map system', () => {
  it('recreates full maps from serialized seed descriptors without mutating the kit', () => {
    const before = JSON.stringify(kit),
      first = generateMap(kit, 'Đêm lệch pha 2042');
    expect(generateMap(kit, JSON.parse(JSON.stringify(first.seed)) as typeof first.seed)).toEqual(
      first,
    );
    const { value, algorithmVersion, kitId, kitVersion } = first.seed;
    expect(generateMap(kit, { kitVersion, kitId, algorithmVersion, value })).toEqual(first);
    expect(JSON.stringify(kit)).toBe(before);
    expect(validator.validate(JSON.parse(JSON.stringify(first)) as GeneratedMap).valid).toBe(true);
  });
  it('validates connectivity, collision, cargo navigation and spawn safety across 1000 seeds', () => {
    const layouts = new Set<string>(),
      exits = new Set<string>(),
      loot = new Set<string>(),
      ghosts = new Set<string>(),
      events = new Set<string>();
    for (let i = 0; i < 1000; i++) {
      const m = generateMap(kit, `station-suite-${i}`);
      expect(validator.validate(m), `seed ${i}`).toEqual({ valid: true, issues: [] });
      expect(m.rooms.map((r) => r.area).sort()).toEqual([...kit.requiredAreas].sort());
      for (const target of [m.extraction, ...m.loot, ...m.ghosts])
        expect(findNavigationPath(m.navigation, m.playerSpawn.id, target.id)).not.toBeNull();
      layouts.add(m.layoutHash);
      exits.add(JSON.stringify(m.extraction.position));
      loot.add(JSON.stringify(m.loot.map((s) => [s.position, s.contentId])));
      ghosts.add(JSON.stringify(m.ghosts));
      events.add(JSON.stringify(m.events));
    }
    for (const variations of [layouts, exits, loot, ghosts, events])
      expect(variations.size).toBeGreaterThan(10);
  }, 20000);
  it('isolates ambient and loot catalog selection from layout and other primary placements', () => {
    const base = generateMap(kit, 'separate-streams');
    const changed = generateMap(
      { ...kit, eventTable: ['event.other'], lootTable: ['artifact.other'] },
      'separate-streams',
    );
    expect(changed.layoutHash).toBe(base.layoutHash);
    expect(changed.ghosts).toEqual(base.ghosts);
    expect(changed.extraction).toEqual(base.extraction);
    expect(changed.loot.map((s) => s.position)).toEqual(base.loot.map((s) => s.position));
    expect(changed.hash).not.toBe(base.hash);
  });
  it('uses a deterministic fallback when attempts are exhausted and rejects an invalid fallback', () => {
    const strict = { ...kit, tuning: { ...kit.tuning, maxAttempts: 1, minimumExtractionHops: 4 } };
    let fallback: GeneratedMap | undefined;
    for (let i = 0; i < 100 && !fallback; i++) {
      const m = generateMap(strict, `fallback-${i}`);
      if (m.fallback) fallback = m;
    }
    expect(fallback).toBeDefined();
    expect(generateMap(strict, fallback!.seed)).toEqual(fallback);
    expect(new MapValidator(strict).validate(fallback!).valid).toBe(true);
    const impossible = {
      ...kit,
      tuning: { ...kit.tuning, maxAttempts: 2 },
      rooms: kit.rooms.map((r) => ({
        ...r,
        obstacles: [{ id: 'blocked-center', position: { x: 0, z: 0 }, size: { x: 2, y: 2, z: 2 } }],
      })),
    };
    try {
      generateMap(impossible, 'abort-before-session');
      expect.fail('must reject');
    } catch (e) {
      expect(e).toBeInstanceOf(MapGenerationError);
      expect((e as MapGenerationError).report.valid).toBe(false);
    }
  });
  it('rejects malformed kit/seed/version inputs before generation', () => {
    for (const value of ['', '   ', 'x'.repeat(129)])
      expect(() => generateMap(kit, value)).toThrow();
    expect(() => generateMap(kit, { ...createMapSeed('v', kit), algorithmVersion: 999 })).toThrow(
      'version',
    );
    expect(() => generateMap(kit, { ...createMapSeed('v', kit), kitVersion: 'old' })).toThrow(
      'version',
    );
    expect(() => parseMapKit({ ...kit, cellSize: NaN })).toThrow();
    const invalid: MapKit[] = [
      { ...kit, rooms: [...kit.rooms, kit.rooms[0]!] },
      { ...kit, requiredAreas: [...kit.requiredAreas, 'missing'] },
      { ...kit, tuning: { ...kit.tuning, lootMin: 9, lootMax: 1 } },
      { ...kit, rooms: kit.rooms.map((r) => ({ ...r, rotations: [4] })) },
      { ...kit, rooms: kit.rooms.map((r) => ({ ...r, spawns: [] })) },
      {
        ...kit,
        rooms: kit.rooms.map((r) => ({ ...r, doors: r.doors.map((d) => ({ ...d, width: NaN })) })),
      },
    ];
    for (const k of invalid) expect(() => validateMapKit(k)).toThrow();
  });
  it('rejects disconnected or overlapping rooms, misaligned/narrow doors and missing geometry', () => {
    const m = generateMap(kit, 'negative-geometry');
    rejects({ ...m, connections: [] }, 'connectivity');
    rejects(
      {
        ...m,
        rooms: m.rooms.map((r, i) => (i === 1 ? { ...r, position: m.rooms[0]!.position } : r)),
      },
      'collision',
    );
    rejects(
      {
        ...m,
        connections: m.connections.map((c, i) => (i === 0 ? { ...c, toDoor: 'absent' } : c)),
      },
      'door',
    );
    rejects({ ...m, colliders: [] }, 'collision');
    const overlapping = {
      ...kit,
      rooms: kit.rooms.map((r) => ({
        ...r,
        obstacles: [...r.obstacles, { ...r.obstacles[0]!, id: 'overlapping' }],
      })),
    };
    expect(
      new MapValidator(overlapping).validate(m).issues.some((i) => i.code === 'collision'),
    ).toBe(true);
    const narrow = {
      ...kit,
      rooms: kit.rooms.map((r) => ({ ...r, doors: r.doors.map((d) => ({ ...d, width: 1 })) })),
    };
    const report = new MapValidator(narrow).validate(m);
    expect(report.issues.some((i) => i.code === 'door')).toBe(true);
  });
  it('rejects forged navigation shortcuts, blocked routes and unsafe/invalid spawns', () => {
    const m = generateMap(kit, 'negative-nav');
    rejects(
      {
        ...m,
        navigation: {
          ...m.navigation,
          edges: [...m.navigation.edges, { from: m.playerSpawn.id, to: m.extraction.id, cost: 0 }],
        },
      },
      'navigation',
    );
    rejects(
      { ...m, ghosts: m.ghosts.map((g) => ({ ...g, position: m.playerSpawn.position })) },
      'safety',
    );
    rejects(
      { ...m, loot: m.loot.map((l, i) => (i === 0 ? { ...l, position: { x: NaN, z: 0 } } : l)) },
      'spawn',
    );
    rejects({ ...m, loot: m.loot.map((l) => ({ ...l, contentId: 'unlicensed' })) }, 'content');
    rejects({ ...m, events: m.events.map((e) => ({ ...e, atSeconds: -1 })) }, 'content');
    const blocked = {
      ...kit,
      rooms: kit.rooms.map((r) => ({
        ...r,
        obstacles: [
          ...r.obstacles,
          { id: 'center', position: { x: 0, z: 0 }, size: { x: 1, y: 2, z: 1 } },
        ],
      })),
    };
    expect(new MapValidator(blocked).validate(m).issues.some((i) => i.code === 'navigation')).toBe(
      true,
    );
  });
  it('supports another location by replacing kit data, without generator branches', () => {
    const areas = new Map(kit.requiredAreas.map((a, i) => [a, `school-area-${i}`]));
    const school: MapKit = {
      ...kit,
      id: 'school',
      version: 'test-1',
      requiredAreas: kit.requiredAreas.map((a) => areas.get(a)!),
      entryArea: areas.get(kit.entryArea)!,
      extractionArea: areas.get(kit.extractionArea)!,
      rooms: kit.rooms.map((r) => ({
        ...r,
        id: `school-${r.id}`,
        area: areas.get(r.area)!,
        labelKey: `school-${r.labelKey}`,
      })),
    };
    const map = generateMap(school, 'school-seed');
    expect(new MapValidator(school).validate(map).valid).toBe(true);
    expect(map.seed.kitId).toBe('school');
    expect(map.rooms.every((r) => r.area.startsWith('school-area-'))).toBe(true);
  });
});
