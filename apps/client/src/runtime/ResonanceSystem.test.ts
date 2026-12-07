import { describe, expect, it, vi } from 'vitest';
import { captureTuning, ghostCatalog } from '@da-hanh/content';
import {
  CaptureBench,
  CaptureSession,
  deriveCaptureRules,
  FixedStepRunner,
} from '@da-hanh/game-core';
import type {
  CaptureAction,
  CaptureActorFacts,
  CaptureEnvironment,
  CaptureTuning,
} from '@da-hanh/shared';

const environment: CaptureEnvironment = {
  rarity: 'Common',
  anomaly: 0,
  equipment: 'baseline',
  spiritState: 'weakened',
};
function fixture(speciesId = 'ma-chuong', assisted = true, tuning: CaptureTuning = captureTuning) {
  const definition = ghostCatalog.ghosts.find((g) => g.id === speciesId)!;
  const bench = new CaptureBench(environment);
  bench.actors.set('a', { battery: 100, connected: true });
  bench.actors.set('b', { battery: 100, connected: true });
  const reserve = vi.spyOn(bench, 'reserve'),
    release = vi.spyOn(bench, 'release'),
    seal = vi.spyOn(bench, 'seal');
  const session = new CaptureSession('session', 'spirit', definition, tuning, bench, assisted);
  session.join('a');
  let sequence = 0;
  const command = (action: CaptureAction, actorId = 'a') =>
    session.command(actorId, {
      sessionId: session.id,
      attempt: session.snapshot().attempt,
      sequence: ++sequence,
      action,
    });
  const tick = (seconds: number, fps = 60) => {
    const runner = new FixedStepRunner({ fixedStepHz: 30, maxCatchupSteps: 5 }, (dt) =>
      session.step(dt),
    );
    for (let i = 0; i < Math.ceil(seconds * fps); i++) runner.advance(1 / fps);
  };
  const prepare = () => {
    expect(command({ type: 'detect' })).toBe(true);
    expect(command({ type: 'scan' })).toBe(true);
    tick(tuning.base.scanSeconds + 0.1);
    expect(command({ type: 'identify', speciesId })).toBe(true);
    command({ type: 'stabilize' });
    tick(tuning.base.stabilizeSeconds + 0.1);
    command({
      type: 'adjust',
      frequency: definition.capture.frequency,
      phase: session.snapshot().target!.phase,
    });
    expect(command({ type: 'start' })).toBe(true);
  };
  const solve = (fps = 60) => {
    const lock = session.snapshot().rules.lockSeconds;
    tick(lock + 0.1, fps);
    expect(session.snapshot().progress.challenge).toBe('waveform');
    tick(lock + 0.1, fps);
    expect(session.snapshot().progress.challenge).toBe('symbols');
    for (const symbol of session.snapshot().target!.symbols) command({ type: 'symbol', symbol });
    expect(session.snapshot().progress.challenge).toBe('rhythm');
    for (let i = 0; i < tuning.base.rhythmBeats; i++) {
      tick(session.snapshot().rules.beatSeconds, fps);
      expect(command({ type: 'beat' })).toBe(true);
    }
    expect(session.snapshot().progress.challenge).toBe('cooperative');
  };
  return { session, bench, definition, command, tick, prepare, solve, reserve, release, seal };
}
describe('Resonance Capture authority', () => {
  for (const ghost of ghostCatalog.ghosts)
    for (const fps of [30, 60, 120]) {
      it(`${ghost.id} completes all seven steps and five locks at ${fps} render Hz`, () => {
        const f = fixture(ghost.id);
        f.prepare();
        f.solve(fps);
        f.command({ type: 'ready' });
        f.tick(f.session.snapshot().rules.lockSeconds + 0.1, fps);
        expect(f.session.snapshot().progress.stage).toBe('seal');
        expect(f.command({ type: 'seal' })).toBe(true);
        expect(f.session.snapshot().result).toMatchObject({
          outcome: 'captured',
          sealedId: 'session/seal',
          reward: { status: 'pending-extraction' },
        });
        expect(f.command({ type: 'seal' })).toBe(false);
        expect(f.command({ type: 'retry' })).toBe(false);
        expect(f.seal).toHaveBeenCalledTimes(1);
        expect(f.reserve).toHaveBeenCalledTimes(1);
        f.session.dispose();
        f.session.dispose();
        expect(f.release).toHaveBeenCalledTimes(1);
      });
    }
  it('requires evidence, identification, stabilization and correct tuning before reserving a box', () => {
    const f = fixture();
    for (const action of [
      { type: 'seal' },
      { type: 'start' },
      { type: 'identify', speciesId: 'ma-chuong' },
    ] as CaptureAction[])
      expect(f.command(action)).toBe(false);
    expect(f.session.snapshot().target).toBeNull();
    expect(f.session.snapshot().evidence).toEqual([]);
    expect(f.reserve).not.toHaveBeenCalled();
    f.command({ type: 'detect' });
    f.command({ type: 'scan' });
    f.tick(1);
    expect(f.command({ type: 'identify', speciesId: 'ma-chuong' })).toBe(false);
    f.tick(1.2);
    f.command({ type: 'identify', speciesId: 'wrong' });
    expect(f.session.snapshot().progress.mistakes).toBe(1);
    expect(f.session.snapshot().progress.stage).toBe('identify');
  });
  it('rejects forged numbers, actor IDs, old attempts and duplicate sequences', () => {
    const f = fixture();
    for (const frequency of [NaN, Infinity, -1, 1.1])
      expect(f.command({ type: 'adjust', frequency, phase: 0 })).toBe(false);
    expect(f.command({ type: 'detect' }, 'intruder')).toBe(false);
    const c = {
      sessionId: 'session',
      attempt: 1,
      sequence: 100,
      action: { type: 'detect' },
    } as const;
    expect(f.session.command('a', c)).toBe(true);
    expect(f.session.command('a', c)).toBe(false);
    expect(f.session.command('a', { ...c, sessionId: 'old' })).toBe(false);
    expect(f.session.command('a', { ...c, attempt: 2 })).toBe(false);
  });
  it('never gains during invalid grace and decays a partial lock after grace; cancel still works', () => {
    const f = fixture();
    f.prepare();
    f.tick(0.5);
    const facts = f.bench.facts('a')!;
    let valid = false;
    vi.spyOn(f.bench, 'facts').mockImplementation(() => ({ ...facts, lineOfSight: valid }));
    const lock = f.session.snapshot().progress.lock;
    f.tick(0.3);
    expect(f.session.snapshot().progress.lock).toBeCloseTo(lock);
    f.tick(1);
    expect(f.session.snapshot().progress.lock).toBeLessThan(lock);
    valid = true;
    f.tick(0.1);
    expect(f.session.snapshot().progress.lock).toBeGreaterThan(0);
    valid = false;
    expect(f.command({ type: 'cancel' })).toBe(true);
    expect(f.release).toHaveBeenCalledTimes(1);
    expect(f.session.snapshot().result?.reward).toBeNull();
  });
  it('uses inclusive tuning tolerance and rejects mismatched waveform phase', () => {
    const f = fixture();
    f.prepare();
    const s = f.session.snapshot();
    f.command({
      type: 'adjust',
      frequency: f.definition.capture.frequency + s.rules.tolerance,
      phase: 0,
    });
    f.tick(s.rules.lockSeconds + 0.1);
    expect(f.session.snapshot().progress.challenge).toBe('waveform');
    f.tick(4);
    expect(f.session.snapshot().progress.challenge).toBe('waveform');
    expect(f.session.snapshot().progress.lock).toBe(0);
  });
  it('assisted rhythm requires spaced presses but does not require reflex timing or audio', () => {
    const f = fixture();
    f.prepare();
    f.tick(4);
    for (const symbol of f.session.snapshot().target!.symbols)
      f.command({ type: 'symbol', symbol });
    expect(f.command({ type: 'beat' })).toBe(true);
    expect(f.command({ type: 'beat' })).toBe(false);
    f.tick(30);
    expect(f.session.snapshot().progress.mistakes).toBe(1);
    expect(f.command({ type: 'beat' })).toBe(true);
  });
  it('timed rhythm counts early presses and missed windows, ending at the error budget', () => {
    const f = fixture('ma-chuong', false);
    f.prepare();
    f.tick(4);
    for (const symbol of f.session.snapshot().target!.symbols)
      f.command({ type: 'symbol', symbol });
    expect(f.command({ type: 'beat' })).toBe(false);
    f.tick(20);
    expect(f.session.snapshot().result?.outcome).toBe('mistakes');
    expect(f.session.snapshot().result?.reward).toBeNull();
  });
  it('releases on timeout, enforces retry cooldown, retains notebook, and invalidates prior commands', () => {
    const f = fixture();
    f.prepare();
    f.tick(181);
    expect(f.session.snapshot().result?.outcome).toBe('timeout');
    // Timeout happened well before tick() returned, so create a new cancellation to test the exact cooldown.
    expect(f.command({ type: 'retry' })).toBe(true);
    f.command({ type: 'cancel' });
    expect(f.command({ type: 'retry' })).toBe(false);
    f.tick(captureTuning.base.retrySeconds);
    expect(f.command({ type: 'retry' })).toBe(true);
    expect(f.session.snapshot().attempt).toBe(3);
    expect(f.session.snapshot().evidence).toHaveLength(3);
    expect(f.session.snapshot().progress.stage).toBe('stabilize');
    expect(
      f.session.command('a', {
        sessionId: 'session',
        attempt: 1,
        sequence: 10000,
        action: { type: 'seal' },
      }),
    ).toBe(false);
  });
  it('fails safely when the box transaction rejects, leaving no seal or reward', () => {
    const f = fixture();
    f.prepare();
    f.solve();
    f.command({ type: 'ready' });
    f.tick(2);
    f.seal.mockReturnValue(false);
    expect(f.command({ type: 'seal' })).toBe(false);
    expect(f.session.snapshot().result).toMatchObject({
      outcome: 'custody',
      sealedId: null,
      reward: null,
    });
    expect(f.release).toHaveBeenCalledTimes(1);
    expect(f.bench.reserve('spirit', 'b')).toBe(true);
  });
  it('freezes party difficulty at reserve, waits for aligned helpers, and tolerates helper disconnect', () => {
    const f = fixture();
    expect(f.session.join('b')).toBe(true);
    f.prepare();
    expect(f.session.join('late')).toBe(false);
    f.solve();
    f.command({ type: 'ready' });
    f.tick(4);
    expect(f.session.snapshot().progress.challenge).toBe('cooperative');
    expect(f.command({ type: 'ready' }, 'b')).toBe(false);
    const difficulty = f.session.snapshot().rules.difficulty;
    f.session.leave('b');
    f.tick(3);
    expect(f.session.snapshot().rules.difficulty).toBe(difficulty);
    expect(f.session.snapshot().progress.stage).toBe('seal');
    expect(f.command({ type: 'seal' })).toBe(true);
  });
  it('allows every connected actor to contribute an independently tuned final lock', () => {
    const f = fixture();
    f.session.join('b');
    f.prepare();
    f.solve();
    f.command({ type: 'adjust', frequency: f.definition.capture.frequency, phase: 0.5 }, 'b');
    f.command({ type: 'ready' }, 'b');
    f.command({ type: 'ready' });
    f.tick(3);
    expect(f.session.snapshot().progress.stage).toBe('seal');
    expect(f.command({ type: 'seal' }, 'b')).toBe(false);
    expect(f.command({ type: 'seal' })).toBe(true);
  });
  it('primary disconnect releases the box and a remaining player can retry without duplicating a spirit', () => {
    const f = fixture();
    f.session.join('b');
    f.prepare();
    f.session.leave('a');
    expect(f.session.snapshot().result?.outcome).toBe('disconnected');
    expect(f.release).toHaveBeenCalledTimes(1);
    f.tick(2.1);
    expect(f.command({ type: 'retry' }, 'b')).toBe(true);
    expect(f.session.snapshot().primary).toBe('b');
    expect(f.session.snapshot().progress.stage).toBe('stabilize');
  });
  it('caps the helper rate bonus with four aligned emitters', () => {
    const f = fixture();
    for (const id of ['b', 'c', 'd']) {
      f.bench.actors.set(id, { battery: 100, connected: true });
      f.session.join(id);
    }
    f.prepare();
    for (const id of ['b', 'c', 'd'])
      f.command({ type: 'adjust', frequency: f.definition.capture.frequency, phase: 0 }, id);
    f.tick(0.1);
    const s = f.session.snapshot();
    expect(s.progress.lock).toBeCloseTo(
      (0.1 / s.rules.lockSeconds) * (1 + captureTuning.base.helperCap),
    );
  });
  it.each(['active', 'freeHands', 'inRange', 'lineOfSight'] as const)(
    'rejects progress when authority fact %s is false',
    (fact) => {
      const f = fixture();
      const facts = f.bench.facts('a')!;
      vi.spyOn(f.bench, 'facts').mockReturnValue({ ...facts, [fact]: false });
      expect(f.command({ type: 'detect' })).toBe(false);
      expect(f.session.snapshot().progress.stage).toBe('detect');
    },
  );
  it('battery depletion and downed status cannot complete a lock or grant rewards', () => {
    const f = fixture();
    f.prepare();
    vi.spyOn(f.bench, 'facts').mockReturnValue({
      ...f.bench.facts('a')!,
      battery: 0,
    } satisfies CaptureActorFacts);
    f.tick(0.1);
    expect(f.session.snapshot().result?.outcome).toBe('conditions');
    expect(f.release).toHaveBeenCalledTimes(1);
    expect(f.seal).not.toHaveBeenCalled();
  });
});
it('difficulty responds to all six factors and preserves the baseline solo path', () => {
  const ghost = ghostCatalog.ghosts[0]!;
  const rules = (env: CaptureEnvironment, players = 1, g = ghost) =>
    deriveCaptureRules(captureTuning, g, env, players);
  const base = rules(environment);
  for (const env of [
    { ...environment, anomaly: 1 },
    { ...environment, rarity: 'Rare' as const },
    { ...environment, spiritState: 'restless' as const },
  ])
    expect(rules(env).difficulty).toBeGreaterThan(base.difficulty);
  expect(rules(environment, 4).difficulty).toBeGreaterThan(base.difficulty);
  expect(rules(environment, 1, ghostCatalog.ghosts[5]!).difficulty).toBeGreaterThan(
    base.difficulty,
  );
  expect(rules({ ...environment, anomaly: 1, equipment: 'calibrated' }).difficulty).toBeLessThan(
    rules({ ...environment, anomaly: 1 }).difficulty,
  );
  expect(base.tolerance).toBe(0.08);
  expect(() => rules({ ...environment, anomaly: NaN })).toThrow();
});
