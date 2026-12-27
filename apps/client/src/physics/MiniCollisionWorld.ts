import RAPIER from '@dimforge/rapier3d-compat';
import type { MiniConfig, MiniPoint } from '@da-hanh/shared';
import type { MiniWorldPort } from '@da-hanh/game-core';
/** The 2D map uses Rapier queries on the X/Z plane, sharing authored rectangles with navigation. */
export class MiniCollisionWorld implements MiniWorldPort {
  private readonly world = new RAPIER.World({ x: 0, y: 0, z: 0 });
  private readonly rotation = { x: 0, y: 0, z: 0, w: 1 };
  private disposed = false;
  constructor(private readonly config: MiniConfig) {
    for (const r of config.map.walls)
      this.world.createCollider(
        RAPIER.ColliderDesc.cuboid(r.w / 2, 50, r.h / 2).setTranslation(
          r.x + r.w / 2,
          0,
          r.y + r.h / 2,
        ),
      );
    this.world.step();
  }
  fits(p: MiniPoint, radius: number): boolean {
    if (this.disposed) return false;
    return (
      [p.x, p.y, radius].every(Number.isFinite) &&
      p.x >= radius &&
      p.y >= radius &&
      p.x <= this.config.map.width - radius &&
      p.y <= this.config.map.height - radius &&
      !this.world.intersectionWithShape(
        { x: p.x, y: 0, z: p.y },
        this.rotation,
        new RAPIER.Ball(radius),
      )
    );
  }
  move(from: MiniPoint, delta: MiniPoint, radius: number): MiniPoint {
    if (this.disposed) return { ...from };
    let p = { ...from };
    for (const axis of ['x', 'y'] as const) {
      const change = delta[axis];
      if (!Number.isFinite(change) || change === 0) continue;
      const hit = this.world.castShape(
        { x: p.x, y: 0, z: p.y },
        this.rotation,
        { x: axis === 'x' ? change : 0, y: 0, z: axis === 'y' ? change : 0 },
        new RAPIER.Ball(radius),
        0,
        1,
        true,
      );
      const fraction = hit ? Math.max(0, hit.time_of_impact - 0.002) : 1;
      p = { ...p, [axis]: p[axis] + change * fraction };
    }
    return p;
  }
  clearLine(a: MiniPoint, b: MiniPoint): boolean {
    if (this.disposed) return false;
    return (
      this.world.castRay(
        new RAPIER.Ray({ x: a.x, y: 0, z: a.y }, { x: b.x - a.x, y: 0, z: b.y - a.y }),
        1,
        true,
      ) === null
    );
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.world.free();
  }
}
