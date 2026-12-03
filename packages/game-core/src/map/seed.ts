import { AppError, type MapSeed } from '@da-hanh/shared';

export const MAP_ALGORITHM_VERSION = 1;
/** FNV-1a over UTF-16 code units; stable on browser and Node. Not cryptographic. */
export function mapHash(text: string): string {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(16).padStart(8, '0');
}
export function createMapSeed(value: string, kit: { id: string; version: string }): MapSeed {
  if (!value.trim() || value.length > 128)
    throw new AppError('INVALID_MAP_SEED', 'Seed must contain 1–128 characters');
  return { value, algorithmVersion: MAP_ALGORITHM_VERSION, kitId: kit.id, kitVersion: kit.version };
}
/** Independent streams prevent event/content selection from changing the room layout. */
export class MapRandom {
  private state: number;
  constructor(seed: MapSeed, stream: string, attempt = 0) {
    const descriptor = {
      value: seed.value,
      algorithmVersion: seed.algorithmVersion,
      kitId: seed.kitId,
      kitVersion: seed.kitVersion,
    };
    this.state = parseInt(mapHash(JSON.stringify([descriptor, stream, attempt])), 16);
  }
  next(): number {
    this.state = (this.state + 0x6d2b79f5) | 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  pick<T>(values: readonly T[]): T {
    const value = values[Math.floor(this.next() * values.length)];
    if (value === undefined) throw new AppError('INVALID_MAP_KIT', 'Empty random selection');
    return value;
  }
  shuffle<T>(values: readonly T[]): T[] {
    const result = [...values];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [result[i], result[j]] = [result[j]!, result[i]!];
    }
    return result;
  }
}
