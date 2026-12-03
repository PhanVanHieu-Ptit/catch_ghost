import RAPIER from '@dimforge/rapier3d-compat';
import { AppError, type Disposable, type GeneratedMap, type MapPosition } from '@da-hanh/shared';

/** Static level adapter. Call preloadPhysics first; caller owns/disposes the world. */
export class MapCollisionWorld implements Disposable {
  private readonly world: RAPIER.World;
  private disposed = false;
  constructor(map: GeneratedMap) {
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    try {
      for (const c of map.colliders)
        this.world.createCollider(
          RAPIER.ColliderDesc.cuboid(c.size.x / 2, c.size.y / 2, c.size.z / 2).setTranslation(
            c.position.x,
            c.position.y,
            c.position.z,
          ),
        );
      this.world.step();
    } catch (error) {
      this.world.free();
      throw error;
    }
  }
  /** Conservative square footprint, also useful for carried cargo. Includes walls/props. */
  isRouteClear(from: MapPosition, to: MapPosition, halfWidth: number, height: number): boolean {
    if (this.disposed)
      throw new AppError('MAP_WORLD_DISPOSED', 'Map physics world has been disposed');
    if (
      ![from.x, from.z, to.x, to.z, halfWidth, height].every(Number.isFinite) ||
      halfWidth <= 0 ||
      height <= 0
    )
      throw new AppError('INVALID_MAP_QUERY', 'Invalid map collision query');
    const origin = { x: from.x, y: height / 2 + 0.05, z: from.z },
      rotation = { x: 0, y: 0, z: 0, w: 1 };
    const shape = new RAPIER.Cuboid(halfWidth, height / 2, halfWidth);
    if (this.world.intersectionWithShape(origin, rotation, shape)) return false;
    return (
      this.world.castShape(
        origin,
        rotation,
        { x: to.x - from.x, y: 0, z: to.z - from.z },
        shape,
        0,
        1,
        true,
      ) === null
    );
  }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.world.free();
  }
}
