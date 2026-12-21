/** Local opt-in diagnostics. No network requests or store/React updates in the frame loop.
 * Keep the source filename specific: generic metrics URLs can be blocked by content filters.
 */
export const auditEnabled =
  typeof location !== 'undefined' && new URLSearchParams(location.search).has('perf');

export function summarize(values: readonly number[]) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return {
    samples: values.length,
    mean: values.reduce((sum, value) => sum + value, 0) / values.length,
    p50: sorted[Math.floor((sorted.length - 1) * 0.5)]!,
    p95: sorted[Math.floor((sorted.length - 1) * 0.95)]!,
    max: sorted[sorted.length - 1]!,
  };
}
export class AuditMetrics {
  private readonly series = new Map<string, number[]>();
  private readonly gauges = new Map<string, number | string | null>();
  record(name: string, value: number) {
    if (!Number.isFinite(value) || value < 0) return;
    let samples = this.series.get(name);
    if (!samples) this.series.set(name, (samples = []));
    // Keep the most recent 1,800 observations (~30 s at 60 Hz).
    if (samples.length >= 1800) samples.shift();
    samples.push(value);
  }
  gauge(name: string, value: number | string | null) {
    this.gauges.set(name, value);
  }
  latest(name: string): number | undefined {
    return this.series.get(name)?.at(-1);
  }
  reset() {
    this.series.clear();
    // Resource gauges describe the current renderer and survive sampling resets.
  }
  snapshot() {
    const frame = this.series.get('frameMs') ?? [];
    return {
      series: Object.fromEntries([...this.series].map(([name, data]) => [name, summarize(data)])),
      gauges: Object.fromEntries(this.gauges),
      fps: frame.length ? (1000 * frame.length) / frame.reduce((a, b) => a + b, 0) : null,
    };
  }
}
export const audit = new AuditMetrics();
if (auditEnabled) Object.assign(globalThis, { __DA_HANH_PERF__: audit });
