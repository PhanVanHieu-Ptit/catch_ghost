import type { MiniConfig, MiniPoint, MiniRect } from '@da-hanh/shared';
export interface MiniWorldPort {
  fits(point: MiniPoint, radius: number): boolean;
  move(from: MiniPoint, delta: MiniPoint, radius: number): MiniPoint;
  clearLine(from: MiniPoint, to: MiniPoint): boolean;
}
export const miniDistance = (a: MiniPoint, b: MiniPoint) => Math.hypot(a.x - b.x, a.y - b.y);
export function miniInside(p: MiniPoint, r: MiniRect): boolean {
  return p.x >= r.x && p.y >= r.y && p.x <= r.x + r.w && p.y <= r.y + r.h;
}
/** Segment/AABB slab query used for deterministic navigation and headless simulation. */
function hit(a: MiniPoint, b: MiniPoint, r: MiniRect, padding: number): number | null {
  let low = 0,
    high = 1;
  for (const axis of ['x', 'y'] as const) {
    const min = r[axis] - padding,
      max = r[axis] + (axis === 'x' ? r.w : r.h) + padding,
      d = b[axis] - a[axis];
    if (Math.abs(d) < 1e-9) {
      if (a[axis] <= min || a[axis] >= max) return null;
      continue;
    }
    let t1 = (min - a[axis]) / d,
      t2 = (max - a[axis]) / d;
    if (t1 > t2) [t1, t2] = [t2, t1];
    low = Math.max(low, t1);
    high = Math.min(high, t2);
    if (low > high) return null;
  }
  return high >= 0 && low <= 1 ? low : null;
}
export class MiniGeometry implements MiniWorldPort {
  private readonly columns: number;
  private readonly rows: number;
  private readonly free: boolean[];
  constructor(readonly config: MiniConfig) {
    this.columns = Math.ceil(config.map.width / config.grid);
    this.rows = Math.ceil(config.map.height / config.grid);
    this.free = Array.from({ length: this.columns * this.rows }, (_, i) =>
      this.fits(this.point(i), config.radius + 1),
    );
  }
  fits(p: MiniPoint, radius: number): boolean {
    return (
      [p.x, p.y, radius].every(Number.isFinite) &&
      p.x >= radius &&
      p.y >= radius &&
      p.x <= this.config.map.width - radius &&
      p.y <= this.config.map.height - radius &&
      !this.config.map.walls.some(
        (r) =>
          p.x > r.x - radius &&
          p.x < r.x + r.w + radius &&
          p.y > r.y - radius &&
          p.y < r.y + r.h + radius,
      )
    );
  }
  clearLine(a: MiniPoint, b: MiniPoint): boolean {
    return this.clear(a, b, 0);
  }
  private clear(a: MiniPoint, b: MiniPoint, r: number): boolean {
    return !this.config.map.walls.some((w) => hit(a, b, w, r) !== null);
  }
  move(from: MiniPoint, delta: MiniPoint, radius: number): MiniPoint {
    let p = { ...from };
    for (const axis of ['x', 'y'] as const) {
      const desired = { ...p, [axis]: p[axis] + delta[axis] };
      let fraction = 1;
      for (const rect of this.config.map.walls) {
        const t = hit(p, desired, rect, radius);
        if (t !== null) fraction = Math.min(fraction, Math.max(0, t - 0.001));
      }
      p = { ...p, [axis]: p[axis] + delta[axis] * fraction };
    }
    return p;
  }
  private point(index: number): MiniPoint {
    return {
      x: ((index % this.columns) + 0.5) * this.config.grid,
      y: (Math.floor(index / this.columns) + 0.5) * this.config.grid,
    };
  }
  private nearest(p: MiniPoint): number {
    const cx = Math.floor(p.x / this.config.grid),
      cy = Math.floor(p.y / this.config.grid);
    let found = -1,
      best = Infinity;
    for (let y = Math.max(0, cy - 3); y <= Math.min(this.rows - 1, cy + 3); y++)
      for (let x = Math.max(0, cx - 3); x <= Math.min(this.columns - 1, cx + 3); x++) {
        const i = y * this.columns + x,
          pt = this.point(i),
          distance = miniDistance(p, pt);
        if (this.free[i] && distance < best && this.clear(p, pt, this.config.radius)) {
          best = distance;
          found = i;
        }
      }
    return found;
  }
  /** Four-connected routes use the same authored walls as Rapier; no corner cutting. */
  route(from: MiniPoint, to: MiniPoint): MiniPoint[] {
    if (this.fits(to, this.config.radius) && this.clear(from, to, this.config.radius))
      return [{ ...to }];
    const start = this.nearest(from),
      end = this.nearest(to);
    if (start < 0 || end < 0) return [];
    const previous = new Int32Array(this.free.length).fill(-1),
      queue = [start];
    previous[start] = start;
    for (let head = 0; head < queue.length && previous[end] === -1; head++) {
      const current = queue[head]!,
        x = current % this.columns,
        y = Math.floor(current / this.columns);
      for (const [nx, ny] of [
        [x - 1, y],
        [x + 1, y],
        [x, y - 1],
        [x, y + 1],
      ]) {
        if (
          nx === undefined ||
          ny === undefined ||
          nx < 0 ||
          ny < 0 ||
          nx >= this.columns ||
          ny >= this.rows
        )
          continue;
        const i = ny * this.columns + nx;
        if (this.free[i] && previous[i] === -1) {
          previous[i] = current;
          queue.push(i);
        }
      }
    }
    if (previous[end] === -1) return [];
    const out: MiniPoint[] = [];
    for (let i = end; i !== start; i = previous[i]!) out.push(this.point(i));
    out.push(this.point(start));
    out.reverse();
    if (this.fits(to, this.config.radius) && this.clear(out.at(-1)!, to, this.config.radius))
      out.push({ ...to });
    return out;
  }
}
