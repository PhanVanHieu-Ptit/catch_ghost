import { expect, it } from 'vitest';
import {
  anomalyLabSite,
  anomalySiteSchema,
  anomalyTuning,
  anomalyTuningSchema,
} from './anomaly.js';
it('validates the complete event catalog and rejects broken balance or site references', () => {
  expect(anomalyTuningSchema.parse(anomalyTuning)).toEqual(anomalyTuning);
  expect(anomalySiteSchema.parse(anomalyLabSite)).toEqual(anomalyLabSite);
  const invalids = [
    { ...anomalyTuning, explorationPerSecond: NaN },
    { ...anomalyTuning, thresholds: [24, 50, 75, 100] },
    { ...anomalyTuning, events: anomalyTuning.events.map(() => anomalyTuning.events[0]) },
    { ...anomalyTuning, director: { ...anomalyTuning.director, budget: 1 } },
    { ...anomalyTuning, sourceDeltas: { ...anomalyTuning.sourceDeltas, ghostCaptured: 5 } },
    { ...anomalyTuning, events: anomalyTuning.events.map((e) => ({ ...e, telegraph: 0 })) },
  ];
  for (const config of invalids) expect(anomalyTuningSchema.safeParse(config).success).toBe(false);
  expect(anomalySiteSchema.safeParse({ ...anomalyLabSite, extraction: 'missing' }).success).toBe(
    false,
  );
});
