/** Bounded process-local token bucket. Peer addresses are transient keys, never logged. */
export class RateLimiter {
  private readonly buckets = new Map<string, { tokens: number; at: number }>();
  constructor(
    private readonly capacity: number,
    private readonly refillPerSecond: number,
    private readonly maxKeys = 10000,
    private readonly now = () => performance.now(),
  ) {}
  accept(key: string): boolean {
    const now = this.now();
    let bucket = this.buckets.get(key);
    if (!bucket) {
      if (this.buckets.size >= this.maxKeys) {
        this.prune();
        if (this.buckets.size >= this.maxKeys) return false;
      }
      bucket = { tokens: this.capacity, at: now };
      this.buckets.set(key, bucket);
    }
    bucket.tokens = Math.min(
      this.capacity,
      bucket.tokens + (Math.max(0, now - bucket.at) * this.refillPerSecond) / 1000,
    );
    bucket.at = now;
    if (bucket.tokens < 1) return false;
    bucket.tokens--;
    return true;
  }
  prune(): void {
    const now = this.now();
    for (const [id, b] of this.buckets)
      if (now - b.at >= (this.capacity / this.refillPerSecond) * 1000) this.buckets.delete(id);
  }
  clear(): void {
    this.buckets.clear();
  }
}
