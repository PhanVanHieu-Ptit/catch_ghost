import { describe, expect, it } from 'vitest';
import { AuditMetrics, summarize } from './frame-observations.js';
describe('performance observations', () => {
  it('reports actual tail latency and no result for unavailable observations', () => {
    expect(summarize([])).toBeNull();
    expect(summarize([40, 10, 20, 30])).toEqual({
      samples: 4,
      mean: 25,
      p50: 20,
      p95: 30,
      max: 40,
    });
    const metrics = new AuditMetrics();
    expect(metrics.snapshot().fps).toBeNull();
    metrics.record('frameMs', 10);
    metrics.record('frameMs', 30);
    expect(metrics.latest('frameMs')).toBe(30);
    expect(metrics.snapshot().fps).toBe(50);
  });
  it('bounds diagnostics through long sessions and resets without losing resource gauges', () => {
    const metrics = new AuditMetrics();
    metrics.gauge('gpuTimer', 'unavailable');
    for (let i = 0; i < 2000; i++) metrics.record('frameMs', i);
    metrics.record('frameMs', Number.NaN);
    metrics.record('frameMs', -1);
    expect(metrics.snapshot().series.frameMs).toMatchObject({ samples: 1800, max: 1999 });
    metrics.reset();
    expect(metrics.latest('frameMs')).toBeUndefined();
    expect(metrics.snapshot()).toEqual({
      series: {},
      gauges: { gpuTimer: 'unavailable' },
      fps: null,
    });
  });
});
