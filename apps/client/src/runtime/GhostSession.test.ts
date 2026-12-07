import { expect, it } from 'vitest';
import { ghostCatalog } from '@da-hanh/content';
import { GhostSession, ghostRegistry } from './GhostSession.js';
function advance(s: GhostSession, seconds: number) {
  for (let i = 0; i < Math.round(seconds * 30); i++) s.advance(1 / 30);
}
it('solo clock pauses without draining equipment or moving ghosts; dispose releases resources', () => {
  const s = new GhostSession('ma-chuong');
  s.system.wake(s.ghost.id);
  advance(s, 3);
  s.setPaused(true);
  const before = s.snapshot();
  s.stimulus('anomaly');
  expect(s.deployAnchor()).toBe(false);
  expect(s.capture()).toBe(false);
  advance(s, 10);
  expect(s.snapshot().time).toBe(before.time);
  expect(s.snapshot().battery).toBe(before.battery);
  expect(s.snapshot().anomalyState).toEqual(before.anomalyState);
  s.setPaused(false);
  advance(s, 1);
  expect(s.snapshot().time).toBeGreaterThan(before.time);
  s.dispose();
  expect(s.system.ghosts.size).toBe(0);
});
it('player movement cannot cross the wall and a real scan requires range and LOS', () => {
  const s = new GhostSession('ma-chuong');
  s.system.wake(s.ghost.id);
  s.setScanning(true);
  advance(s, 5);
  expect(s.notebook.size).toBe(0);
  s.setMove(1, 0);
  advance(s, 5);
  expect(s.actor.position.x).toBeLessThan(5.5);
  s.dispose();
});
it('feeds wake, anchor and capture commits into the shared anomaly meter once per instance', () => {
  const s = new GhostSession('ma-chuong');
  s.system.wake(s.ghost.id);
  advance(s, 3); // The actual wake commits after its spawn warning, not at button press.
  expect(s.anomalyDirector.snapshot().value).toBeCloseTo(10.24, 2);
  s.deployAnchor();
  const afterAnchor = s.anomalyDirector.snapshot().value;
  s.deployAnchor();
  expect(s.anomalyDirector.snapshot().value).toBe(afterAnchor);
  expect(s.reserveCapture(s.ghost.id, s.actor.id)).toBe(true);
  expect(s.sealCapture(s.ghost.id, s.actor.id)).toBe(true);
  expect(s.anomalyDirector.snapshot()).toMatchObject({ value: 0, reason: 'ghostCaptured' });
  expect(s.sealCapture(s.ghost.id, s.actor.id)).toBe(false);
  s.dispose();
});
it('publishes terminal anomaly immediately, cancels capture and freezes the solo simulation', () => {
  const s = new GhostSession('ma-chuong');
  for (let i = 0; i < 10; i++)
    s.anomalyDirector.signal('ghostAwakened', `fixture/${i}`, {
      difficulty: 'standard',
      players: 1,
      progress: 0,
    });
  expect(s.store.getState().anomalyState).toMatchObject({ value: 100, ended: true });
  const time = s.system.time;
  advance(s, 2);
  expect(s.system.time).toBe(time);
  expect(s.actor.active).toBe(false);
  s.dispose();
});
it('can calm the time-shift capture condition at high team anomaly, avoiding a capture/relief deadlock', () => {
  const s = new GhostSession('ke-dao-gio');
  for (let i = 0; i < 10; i++)
    s.anomalyDirector.signal('environment', `fixture/${i}`, {
      difficulty: 'standard',
      players: 1,
      progress: 0,
    });
  s.stabilize();
  advance(s, 5);
  expect(s.anomaly).toBeGreaterThan(0.2);
  expect(s.captureContext(s.ghost, s.actor.id)!.stableSeconds).toBeGreaterThanOrEqual(4);
  s.dispose();
});
it.each(ghostCatalog.ghosts.map((g) => g.id))(
  'lab can identify and seal %s with its actual counterplay',
  (id) => {
    const s = new GhostSession(id),
      d = ghostRegistry.require(id);
    s.system.wake(s.ghost.id);
    // Navigate the same open lower passage as touch/keyboard input, without setting world coordinates.
    s.setMove(0, 1);
    advance(s, 1.25);
    s.setMove(1, 0);
    advance(s, 3.75);
    s.clearInput();
    // Follow only perceived public lab position, walking toward the real ghost while scanning its effects.
    s.setScanning(true);
    for (let i = 0; i < 3000 && !s.capsule && s.actor.active; i++) {
      const g = s.ghost,
        dx = g.position.x - s.actor.position.x,
        dz = g.position.z - s.actor.position.z,
        distance = Math.hypot(dx, dz);
      s.setMove(
        distance > 2.8 ? dx / Math.max(distance, 1) : 0,
        distance > 2.8 ? dz / Math.max(distance, 1) : 0,
      );
      s.setLight(1);
      s.stabilize();
      s.extinguish();
      s.configure({ identifiedAs: id, recipe: d.capture.recipe, frequency: d.capture.frequency });
      if (!s.channeling) {
        s.deployAnchor();
        if (s.system.eligibility(g.id, s.actor.id) === null) {
          s.clearInput();
          s.setScanning(true);
          s.capture();
        }
      }
      s.advance(1 / 30);
    }
    expect(s.notebook.size).toBe(3);
    expect(s.capsule).toBe('lab-spirit');
    expect(s.ghost.state).toBe('Captured');
    expect(s.health).toBeGreaterThan(0);
    s.dispose();
  },
);
