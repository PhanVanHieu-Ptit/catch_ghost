import type { LiteConfig } from '@da-hanh/shared';
import type { EntityDefinition } from '../engine.js';
import type { createLiteLayout } from './layout.js';

/** Authored fixture transforms shared by physics and presentation. No engine handles. */
export interface LiteFixtures {
  readonly geometry: readonly EntityDefinition[];
  readonly loot: readonly EntityDefinition[];
  readonly hiding: readonly EntityDefinition[];
  readonly switches: readonly EntityDefinition[];
  readonly exit: EntityDefinition;
  readonly player: EntityDefinition;
  readonly entities: readonly EntityDefinition[];
}
export function createLiteFixtures(
  config: LiteConfig,
  layout: ReturnType<typeof createLiteLayout>,
): LiteFixtures {
  const geometry: EntityDefinition[] = [config.map.floor, ...config.map.boxes].map((box) => ({
    ...box,
    kind: box.kind === 'door' ? 'door' : 'solid',
  }));
  const loot: EntityDefinition[] = layout.loot.map((item) => ({
    id: item.id,
    kind: 'solid',
    position: [item.position.x, item.position.y, item.position.z],
    size: config.world.lootSize,
    color: item.color,
  }));
  const hiding: EntityDefinition[] = config.map.hiding.map((hide) => ({
    ...hide,
    kind: 'solid',
    size: config.world.hidingSize,
    color: '#85c9b6',
  }));
  const switches: EntityDefinition[] = config.map.boxes
    .filter((box) => box.kind === 'door')
    .map((door) => ({
      id: door.id.replace('door.', 'switch.'),
      kind: 'solid',
      position: [
        door.position[0] + config.world.switchOffset[0],
        door.position[1] + config.world.switchOffset[1],
        door.position[2] + config.world.switchOffset[2],
      ],
      size: config.world.switchSize,
      color: '#dab06a',
    }));
  const exit: EntityDefinition = {
    id: 'exit',
    kind: 'solid',
    position: config.map.exit,
    size: config.world.exitSize,
    color: '#85c9b6',
  };
  const player: EntityDefinition = {
    id: 'player',
    kind: 'player',
    position: config.map.player,
    size: [0.6, 1.8, 0.6],
    color: '#85c9b6',
  };
  return {
    geometry,
    loot,
    hiding,
    switches,
    exit,
    player,
    entities: [...geometry, ...loot, ...hiding, ...switches, exit, player],
  };
}
