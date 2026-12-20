import { prototypeDefinition } from '@da-hanh/content';
import {
  createLiteFixtures,
  type EntityRegistry,
  type PrototypeDefinition,
  type createLiteLayout,
} from '@da-hanh/game-core';
import type { LiteConfig, LiteWorld } from '@da-hanh/shared';
import type { PhysicsWorld } from '../physics/PhysicsWorld.js';
type WorldPhysics = Pick<
  PhysicsWorld,
  'lineOfSight' | 'segmentClear' | 'remove' | 'addStaticFixture' | 'moveDoor'
>;

export function liteWorldDefinition(
  config: LiteConfig,
  layout: ReturnType<typeof createLiteLayout>,
  fixtures = createLiteFixtures(config, layout),
): PrototypeDefinition {
  return {
    ...prototypeDefinition,
    controller: { ...prototypeDefinition.controller, ...config.movement },
    reach: config.reach,
    entities: fixtures.entities,
  };
}

/** Translates solo authority operations into the one Rapier world and render entities. */
export class LiteWorldAdapter {
  readonly port: LiteWorld;
  constructor(
    config: LiteConfig,
    registry: EntityRegistry,
    physics: WorldPhysics,
    occupants: () => Iterable<{ readonly x: number; readonly z: number }>,
  ) {
    this.port = {
      lineOfSight: (a, b, ignore) => physics.lineOfSight(a, b, ignore),
      segmentClear: (a, b) => physics.segmentClear(a, b, config.enemy.radius, config.enemy.height),
      removeLoot: (id) => {
        physics.remove(id);
        registry.require(id).active = false;
      },
      placeLoot: (item, p) => {
        const entity = registry.require(item.id);
        if (!physics.addStaticFixture({ ...entity.definition, position: [p.x, p.y, p.z] }))
          return false;
        Object.assign(entity.position, p);
        Object.assign(entity.previous, p);
        entity.active = true;
        return true;
      },
      door: (id, open) => {
        const entity = registry.require(id),
          [x, y, z] = entity.definition.position;
        if (!open) {
          const player = registry.require('player').position;
          const positions = [player, ...occupants()];
          if (
            positions.some(
              (p) =>
                Math.abs(p.x - x) < entity.definition.size[0] / 2 + config.world.doorClearanceX &&
                Math.abs(p.z - z) < config.world.doorClearanceZ,
            )
          )
            return false;
        }
        entity.position.y = y + (open ? config.world.doorLift : 0);
        physics.moveDoor(id, { x, y: entity.position.y, z });
        return true;
      },
    };
  }
}
