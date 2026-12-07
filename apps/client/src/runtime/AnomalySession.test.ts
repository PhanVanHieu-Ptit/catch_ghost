import { expect, it } from 'vitest';
import { anomalyLabSite, anomalyTuning } from '@da-hanh/content';
import { AnomalyEnvironment } from '@da-hanh/game-core';
import type { AnomalyEvent, AnomalyEventType } from '@da-hanh/shared';
import { AnomalySession } from './AnomalySession.js';
const event = (type: AnomalyEventType, target: string): AnomalyEvent => ({
  id: `${type}/${target}`,
  type,
  target,
  phase: 'active',
  startsAt: 0,
  endsAt: 5,
});
function field() {
  return new AnomalyEnvironment(anomalyLabSite, anomalyTuning.effects);
}
it('never closes the only primary route, blocks occupied geometry and respects combined effects', () => {
  const w = field();
  // Cargo and objectives are protected even with no investigator present.
  expect(w.safe('doorClose', 'primary')).toBe(false);
  expect(w.apply(event('doorClose', 'service-door'))).toBe(true);
  expect(w.safe('doorClose', 'primary')).toBe(false);
  w.release(event('doorClose', 'service-door'));
  w.actors.set('p', 'hall');
  expect(w.safe('doorClose', 'service-door')).toBe(false);
  w.actors.set('p', 'entry');
  w.occupiedLinks.add('service-door');
  expect(w.safe('doorClose', 'service-door')).toBe(false);
});
it('swaps only an empty validated branch and waits to restore while actors/cargo/anchors occupy it', () => {
  const w = field(),
    e = event('corridorShift', 'service-loop');
  expect(w.apply(e)).toBe(false); // Archive still contains a required artifact.
  w.artifacts.get('archive-relic')!.collected = true;
  expect(w.apply(e)).toBe(true);
  expect(w.links().find((l) => l.id === 'service-loop')!.to).toBe('archive');
  w.cargo.set('box', 'service');
  expect(w.release(e)).toBe(false);
  w.cargo.clear();
  w.actors.set('p', 'service');
  expect(w.release(e)).toBe(false);
  w.actors.clear();
  w.anchors.add('archive');
  expect(w.release(e)).toBe(false);
  w.anchors.clear();
  expect(w.release(e)).toBe(true);
  expect(w.topologyVersion).toBe(2);
});
it('power, scanner, false light, artifact load and ghost hearing are reversible; secrets latch open', () => {
  const w = field();
  w.ghosts.get('archive-spirit')!.awake = true;
  const effects = [
    event('powerOutage', 'hall'),
    event('deviceNoise', 'archive'),
    event('falseLight', 'service'),
    event('artifactAwaken', 'archive-relic'),
    event('ghostBehavior', 'archive-spirit'),
    event('secretOpen', 'secret-door'),
  ];
  for (const e of effects) expect(w.apply(e)).toBe(true);
  expect(w.lightAt('hall')).toBe(anomalyTuning.effects.outageLight);
  expect(w.scan('archive')).toBeNull();
  expect(w.artifactWeight('archive-relic')).toBe(8 * anomalyTuning.effects.awakenedLoad);
  expect(w.hearing('archive-spirit')).toBe(anomalyTuning.effects.ghostHearing);
  w.actors.set('p', 'secret');
  for (const e of effects) expect(w.release(e)).toBe(true);
  expect(w.links().some((e) => e.to === 'secret')).toBe(true);
  expect(w.scan('archive')).toEqual(['archive-relic']);
  expect(w.lightAt('hall')).toBe(1);
  expect(w.artifactWeight('archive-relic')).toBe(8);
  expect(w.hearing('archive-spirit')).toBe(1);
});
it('does not interfere with an ongoing capture or awaken a captured ghost', () => {
  const w = field();
  w.captureBusy = true;
  expect(w.apply(event('deviceNoise', 'archive'))).toBe(false);
  w.ghosts.get('archive-spirit')!.awake = true;
  expect(w.apply(event('ghostBehavior', 'archive-spirit'))).toBe(false);
  w.captureBusy = false;
  w.ghosts.get('archive-spirit')!.captured = true;
  expect(w.apply(event('ghostBehavior', 'archive-spirit'))).toBe(false);
});
it('validates positional actions; repeated pickup/anchor/wake cannot farm or spam the meter', () => {
  const s = new AnomalySession('test', { difficulty: 'standard', players: 1, progress: 0 }, 30);
  expect(s.collect()).toBe(false);
  expect(s.wake()).toBe(false);
  expect(s.move('archive')).toBe(false);
  expect(s.anchor()).toBe(true);
  expect(s.anchor()).toBe(false);
  expect(s.move('hall')).toBe(true);
  expect(s.move('archive')).toBe(true);
  expect(s.collect()).toBe(true);
  expect(s.collect()).toBe(false);
  expect(s.wake()).toBe(true);
  expect(s.wake()).toBe(false);
  expect(s.director.snapshot().value).toBe(34);
  s.setPaused(true);
  const before = s.snapshot();
  s.advance(1);
  expect(s.snapshot()).toEqual(before);
  expect(s.move('hall')).toBe(false);
  s.dispose();
  expect(s.world.effects.size).toBe(0);
});
it('fixed ticks give equal outcomes across 30/60/120 FPS; paused time does not catch up', () => {
  const run = (fps: number) => {
    const s = new AnomalySession('fps', { difficulty: 'standard', players: 1, progress: 0 }, 75);
    for (let i = 0; i < fps * 10; i++) s.advance(1 / fps);
    const result = s.director.snapshot();
    s.dispose();
    return result;
  };
  expect(run(30)).toEqual(run(60));
  expect(run(60)).toEqual(run(120));
});
