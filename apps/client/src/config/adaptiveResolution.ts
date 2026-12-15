/** Presentation-only controller. Slow windows reduce cost quickly; recovery is deliberately slower. */
export class AdaptiveResolution {
  private seconds = 0;
  private frames = 0;
  private slowWindows = 0;
  private fastWindows = 0;
  private scale: number;
  constructor(
    readonly maximum: number,
    readonly targetFps: 30 | 60,
    readonly minimum = Math.min(0.65, maximum),
  ) {
    this.scale = maximum;
  }
  get dpr() {
    return this.scale;
  }
  sample(delta: number): number | null {
    // Ignore suspension/hidden-tab gaps; they are not evidence of GPU pressure.
    if (!Number.isFinite(delta) || delta <= 0 || delta >= 0.25) {
      this.seconds = this.frames = this.slowWindows = this.fastWindows = 0;
      return null;
    }
    this.seconds += delta;
    this.frames++;
    if (this.seconds < 2) return null;
    const frameMs = (this.seconds * 1000) / this.frames;
    const budgetMs = 1000 / this.targetFps;
    this.seconds = this.frames = 0;
    this.slowWindows = frameMs > budgetMs * 1.18 ? this.slowWindows + 1 : 0;
    this.fastWindows = frameMs < budgetMs * 1.04 ? this.fastWindows + 1 : 0;
    let next = this.scale;
    if (this.slowWindows >= 2) {
      next = Math.max(this.minimum, this.scale - 0.1);
      this.slowWindows = this.fastWindows = 0;
    } else if (this.fastWindows >= 4) {
      next = Math.min(this.maximum, this.scale + 0.05);
      this.slowWindows = this.fastWindows = 0;
    }
    next = Math.max(this.minimum, Math.min(this.maximum, Math.round(next * 100) / 100));
    if (Math.abs(next - this.scale) < 0.001) return null;
    this.scale = next;
    return next;
  }
}
