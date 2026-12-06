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
  advance(s, 10);
  expect(s.snapshot().time).toBe(before.time);
  expect(s.snapshot().battery).toBe(before.battery);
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
