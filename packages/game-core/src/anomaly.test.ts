import { describe, expect, it, vi } from 'vitest';
import {
  anomalyEventTypes,
  type AnomalyContext,
  type AnomalyEventType,
  type AnomalyTuning,
  type AnomalyWorld,
} from '@da-hanh/shared';
import { anomalyBand, AnomalyDirector } from './anomaly.js';

// Independent fixture; domain tests need no content or platform dependency.
const context: AnomalyContext = { difficulty: 'standard', players: 1, progress: 1 };
const tuning: AnomalyTuning = {
  version: 'test-1',
  initial: 60,
  thresholds: [25, 50, 75, 100],
  explorationPerSecond: 0,
  sourceDeltas: {
    artifactCollected: 6,
    ghostAwakened: 10,
    environment: 4,
    ghostCaptured: -15,
    anchorActivated: -12,
  },
  sourceCooldown: 5,
  effects: { outageLight: 0.35, awakenedLoad: 1.2, ghostHearing: 1.5 },
  director: {
    interval: 1,
    globalCooldown: 3,
    budget: 4,
    refillPerSecond: 0.1,
    maxConcurrent: 2,
    partyPressure: 0.2,
    progressPressure: 0.4,
  },
  difficulty: {
    guided: { gain: 0.7, pressure: 0.7 },
    standard: { gain: 1, pressure: 1 },
    unstable: { gain: 1.3, pressure: 1.3 },
  },
  events: anomalyEventTypes.map((type) => ({
    type,
    minValue: 25,
    minProgress: 0,
    weight: 1,
    cost: 2,
    cooldown: 10,
    telegraph: 2,
    duration: 4,
  })),
};
function fixture(config = tuning, seed = 'seed') {
  const world: AnomalyWorld = {
    targets: (type) => [`${type}/room`],
    safe: () => true,
    apply: vi.fn(() => true),
    release: vi.fn(() => true),
    endCycle: vi.fn(),
  };
  return { world, director: new AnomalyDirector(seed, config, world) };
}
function tick(d: AnomalyDirector, seconds: number, c = context) {
  for (let i = 0; i < seconds * 30; i++) d.step(1 / 30, c);
}
describe('Anomaly meter', () => {
  it.each([
    [0, 0],
    [24.999, 0],
    [25, 1],
    [49.999, 1],
    [50, 2],
    [74.999, 2],
    [75, 3],
    [99.999, 3],
    [100, 4],
  ])('maps %s to band %s', (value, band) => {
    expect(anomalyBand(value)).toBe(band);
  });
  it('records every source, deduplicates commits and clamps relief; environment uses a cooldown', () => {
    const { director: d } = fixture({ ...tuning, initial: 0 });
    expect(d.signal('artifactCollected', 'item', context)).toBe(true);
    expect(d.signal('artifactCollected', 'item', context)).toBe(false);
    d.signal('ghostAwakened', 'g', context);
    expect(d.snapshot().value).toBe(16);
    d.signal('environment', 'pipe', context);
    expect(d.signal('environment', 'pipe', context)).toBe(false);
    expect(d.snapshot().value).toBe(20);
    d.signal('ghostCaptured', 'g', context);
    expect(d.snapshot().value).toBe(5);
    d.signal('anchorActivated', 'socket', context);
    expect(d.snapshot().value).toBe(0);
    tick(d, 6);
    expect(d.signal('environment', 'pipe', context)).toBe(true);
    expect(d.signal('anchorActivated', 'socket', context)).toBe(false);
  });
  it('scales positive gain with difficulty and keeps relief independent of roster/difficulty', () => {
    const { director: d } = fixture();
    const hard = { ...context, difficulty: 'unstable', players: 4 } as const;
    d.signal('ghostAwakened', 'g', hard);
    expect(d.snapshot().value).toBe(73);
    d.signal('ghostCaptured', 'g', hard);
    expect(d.snapshot().value).toBe(58);
  });
  it('ends the cycle once at 100, cleans leases, rejects further gains/relief and freezes exploration', () => {
    const { director: d, world } = fixture({ ...tuning, initial: 99, explorationPerSecond: 1 });
    tick(d, 5);
    expect(d.snapshot()).toMatchObject({ value: 100, band: 4, ended: true, events: [] });
    expect(world.endCycle).toHaveBeenCalledTimes(1);
    const endTime = d.snapshot().time;
    expect(d.signal('ghostCaptured', 'g', context)).toBe(false);
    tick(d, 4);
    expect(d.snapshot().time).toBe(endTime);
  });
  it('rejects invalid timestep/exposure/roster facts before mutating state', () => {
    const { director: d } = fixture();
    const before = d.snapshot();
    for (const dt of [NaN, Infinity, -1, 0, 2]) expect(() => d.step(dt, context)).toThrow();
    expect(() => d.step(1 / 30, { ...context, players: 5 })).toThrow();
    expect(() => d.step(1 / 30, context, NaN)).toThrow();
    expect(d.snapshot()).toEqual(before);
  });
});
describe('AnomalyDirector', () => {
  it('replays the same seed/action log byte-for-byte and uses a separate stream from layout RNG', () => {
    const a = fixture(),
      b = fixture(),
      other = fixture(tuning, 'different');
    for (let i = 0; i < 600; i++)
      for (const { director } of [a, b, other]) director.step(1 / 30, context);
    expect(JSON.stringify(a.director.snapshot())).toBe(JSON.stringify(b.director.snapshot()));
    expect(a.director.snapshot().history).not.toEqual(other.director.snapshot().history);
    const copy = a.director.snapshot();
    copy.events[0]!.target = 'mutated';
    expect(a.director.snapshot().events[0]!.target).not.toBe('mutated');
  });
  it('applies only after telegraph and cancels if occupancy changes before commit; costs/cooldowns stay spent', () => {
    const { director: d, world } = fixture();
    tick(d, 1);
    expect(world.apply).not.toHaveBeenCalled();
    const event = d.snapshot().events[0]!;
    world.safe = () => false;
    tick(d, 3);
    expect(world.apply).not.toHaveBeenCalled();
    expect(d.snapshot().history).toContainEqual({
      id: event.id,
      type: event.type,
      at: expect.any(Number),
      result: 'cancelled',
    });
    expect(d.snapshot().budget).toBeLessThan(3);
  });
  it('skips an empty safe pool without consuming random draws or budget', () => {
    const { director: d, world } = fixture();
    world.safe = () => false;
    const before = d.snapshot();
    tick(d, 30);
    expect(d.snapshot()).toMatchObject({
      sequence: 0,
      randomState: before.randomState,
      budget: before.budget,
      events: [],
    });
  });
  it('enforces event budgets and concurrent caps including telegraphs and pending restoration', () => {
    const { director: d, world } = fixture({
      ...tuning,
      initial: 75,
      sourceDeltas: { ...tuning.sourceDeltas, environment: 0 },
    });
    world.release = () => false;
    for (let i = 0; i < 1800; i++) {
      d.step(1 / 30, context);
      expect(d.snapshot().events.length).toBeLessThanOrEqual(2);
      expect(d.snapshot().budget).toBeGreaterThanOrEqual(0);
    }
    expect(d.snapshot().events).toHaveLength(2);
    expect(d.snapshot().events.every((e) => e.phase === 'restoring')).toBe(true);
    expect(d.snapshot().sequence).toBe(2);
    world.release = () => true;
    tick(d, 1);
    expect(d.snapshot().events.some((e) => e.phase === 'restoring')).toBe(false);
  });
  it('keeps event type cooldowns and filters band/progress while pressure changes scheduling pace', () => {
    const event = tuning.events[0]!;
    const config = {
      ...tuning,
      director: { ...tuning.director, budget: 20, refillPerSecond: 1 },
      events: [{ ...event, minValue: 50, minProgress: 0.5 }],
    };
    const { director: d } = fixture(config);
    tick(d, 5, { ...context, progress: 0 });
    expect(d.snapshot().sequence).toBe(0);
    tick(d, 40);
    const scheduled = d.snapshot().history.filter((e) => e.result === 'scheduled');
    expect(scheduled.length).toBeGreaterThan(1);
    for (let i = 1; i < scheduled.length; i++)
      expect(scheduled[i]!.at - scheduled[i - 1]!.at).toBeGreaterThanOrEqual(
        event.telegraph + event.duration + event.cooldown - 1e-8,
      );
    const low = fixture(tuning),
      high = fixture(tuning);
    tick(low.director, 7, { ...context, progress: 0 });
    tick(high.director, 7, { ...context, difficulty: 'unstable', players: 4 });
    expect(high.director.snapshot().budget).toBeGreaterThan(low.director.snapshot().budget);
  });
  it.each(anomalyEventTypes)(
    'dispatches %s through the real world port and releases its effect',
    (type: AnomalyEventType) => {
      const { director: d, world } = fixture({
        ...tuning,
        events: [tuning.events.find((e) => e.type === type)!],
      });
      tick(d, 8);
      expect(world.apply).toHaveBeenCalledWith(expect.objectContaining({ type }));
      expect(world.release).toHaveBeenCalledWith(expect.objectContaining({ type }));
    },
  );
});
