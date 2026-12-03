import { z } from 'zod';
import type { MapKit } from '@da-hanh/shared';
import station from './station-zero.json' with { type: 'json' };

const id = z.string().min(1).max(120);
const positive = z.number().finite().positive();
const position = z.strictObject({ x: z.number().finite(), z: z.number().finite() });
const count = z.number().int().min(0).max(64);
export const mapKitSchema = z.strictObject({
  id,
  version: id,
  labelKey: id,
  cellSize: positive,
  wallHeight: positive,
  wallThickness: positive,
  requiredAreas: z.array(id).min(2).max(64),
  entryArea: id,
  extractionArea: id,
  rooms: z
    .array(
      z.strictObject({
        id,
        area: id,
        labelKey: id,
        size: position,
        rotations: z.array(z.number().int().min(0).max(3)).min(1),
        doors: z.array(
          z.strictObject({
            id,
            side: z.enum(['north', 'east', 'south', 'west']),
            offset: z.number().finite(),
            width: positive,
            height: positive,
            profile: id,
          }),
        ),
        spawns: z.array(
          z.strictObject({
            id,
            kind: z.enum(['player', 'loot', 'ghost', 'extraction', 'event']),
            position,
            radius: positive,
          }),
        ),
        obstacles: z.array(
          z.strictObject({
            id,
            position,
            size: z.strictObject({ x: positive, y: positive, z: positive }),
          }),
        ),
      }),
    )
    .min(2)
    .max(256),
  lootTable: z.array(id).min(1),
  ghostTable: z.array(id).min(1),
  eventTable: z.array(id).min(1),
  tuning: z.strictObject({
    maxAttempts: z.number().int().min(1).max(100),
    minimumLoops: count,
    minimumExtractionHops: z.number().int().min(1).max(63),
    agentRadius: positive,
    agentHeight: positive,
    cargoWidth: positive,
    clearance: positive,
    spawnSafeRadius: positive,
    lootMin: count,
    lootMax: count,
    ghostCount: count,
    eventCount: count,
    eventStartSeconds: z.number().finite().nonnegative(),
    eventEndSeconds: positive,
  }),
});
/** Structural validation at the content boundary; core also validates geometric semantics. */
export function parseMapKit(value: unknown): MapKit {
  return mapKitSchema.parse(value);
}
export const stationZeroKit: MapKit = parseMapKit(station);
