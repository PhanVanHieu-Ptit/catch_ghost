import { expect, it } from 'vitest';
import { TutorialSession, parseTutorialProgress } from './TutorialSession.js';
import { createSessionStore } from './sessionStore.js';
import type { InventoryAction, MissionAction } from '@da-hanh/shared';
const tick = (s: TutorialSession, seconds: number) => {
  for (let i = 0; i < Math.ceil(seconds * 10); i++) s.advance(0.1);
};
it('requires actual movement, camera turn and carrying distance, and resets unfinished carry on drop', () => {
  const s = new TutorialSession();
  const snapshot = createSessionStore().getState();
  s.observe(snapshot, 0, 0);
  s.observe({ ...snapshot, x: 1.1 }, 0, 0);
  expect(s.store.getState().completed).toBe(false);
  s.observe({ ...snapshot, x: 1.1 }, 0.3, 0);
  expect(s.store.getState().completed).toBe(true);
  s.setLesson(1);
  s.observe({ ...snapshot, x: 5 }, 0, 0);
  expect(s.store.getState().completed).toBe(false);
  const held = { id: 'sample', durability: 100, waiting: false, definition: {} } as NonNullable<
    typeof snapshot.held
  >;
  s.observe({ ...snapshot, held, x: 5 }, 0, 0);
  s.observe({ ...snapshot, x: 6.1 }, 0, 0); // Dropping cannot award distance.
  expect(s.store.getState().completed).toBe(false);
  s.observe({ ...snapshot, held, x: 6.1 }, 0, 0);
  s.observe({ ...snapshot, held, x: 7.2 }, 0, 0);
  expect(s.store.getState().completed).toBe(true);
  s.dispose();
});
it('trains equipment, identification, all capture locks, anomaly mitigation, extraction and base upgrade through isolated authorities', () => {
  const s = new TutorialSession(2);
  try {
    const sendInventory = (a: InventoryAction) => s.inventory.send(a);
    const scanner = s.inventory.store
      .getState()
      .snapshot!.items.find((i) => i.definitionId === 'anomaly-scanner')!;
    sendInventory({
      type: 'move',
      itemId: scanner.id,
      quantity: 1,
      to: { kind: 'equipment', actorId: 'investigator-1', slot: 'hand' },
    });
    sendInventory({ type: 'use', itemId: scanner.id });
    tick(s, 0.1);
    expect(s.store.getState().completed).toBe(true);
    s.setLesson(3);
    s.captureCommand({ type: 'detect' });
    s.captureCommand({ type: 'scan' });
    tick(s, 2.2);
    s.captureCommand({ type: 'identify', speciesId: 'wrong' });
    expect(s.store.getState().completed).toBe(false);
    s.captureCommand({ type: 'identify', speciesId: 'ma-chuong' });
    expect(s.store.getState().completed).toBe(true);
    s.setLesson(4);
    s.captureCommand({ type: 'stabilize' });
    tick(s, 2.2);
    const target = s.capture.snapshot().target!;
    s.captureCommand({ type: 'adjust', frequency: target.frequency, phase: target.phase });
    s.captureCommand({ type: 'start' });
    tick(s, 5);
    for (const symbol of target.symbols) s.captureCommand({ type: 'symbol', symbol });
    for (let i = 0; i < s.capture.snapshot().rules.rhythmBeats; i++) {
      tick(s, s.capture.snapshot().rules.beatSeconds);
      s.captureCommand({ type: 'beat' });
    }
    s.captureCommand({ type: 'ready' });
    tick(s, 3);
    s.captureCommand({ type: 'seal' });
    expect(s.store.getState().completed).toBe(true);
    s.setLesson(5);
    expect(s.anomaly.move('archive')).toBe(false);
    s.anomaly.move('hall');
    s.anomaly.move('archive');
    s.anomaly.collect();
    tick(s, 0.1);
    expect(s.store.getState().completed).toBe(false);
    s.anomaly.anchor();
    tick(s, 0.1);
    expect(s.store.getState().completed).toBe(true);
    s.setLesson(6);
    const send = (a: MissionAction) => {
      s.missionCommand(a);
      expect(s.store.getState().mission?.error, JSON.stringify(a)).toBeNull();
    };
    send({ type: 'prepare' });
    send({ type: 'ready' });
    send({ type: 'deploy' });
    send({ type: 'loaded' });
    send({ type: 'move', nodeId: 'platform' });
    tick(s, 2.2);
    send({ type: 'move', nodeId: 'archive' });
    tick(s, 2.2);
    send({ type: 'task' });
    tick(s, 3.2);
    const item = s.mission
      .snapshot()
      .cargo.find((c) => c.nodeId === 'archive' && c.kind === 'artifact')!;
    send({ type: 'pickup', itemId: item.id });
    send({ type: 'move', nodeId: 'platform' });
    tick(s, 2.2);
    send({ type: 'move', nodeId: 'entry' });
    tick(s, 2.2);
    send({ type: 'deposit', itemId: item.id });
    tick(s, 3.2);
    send({ type: 'launch', confirmedRevision: null });
    tick(s, 7.5);
    expect(s.mission.snapshot().manifest?.outcome).toBe('Success');
    expect(s.store.getState().completed).toBe(true);
    expect(s.mission.snapshot().rewards).toEqual([]);
    s.setLesson(7);
    const credits = s.base.snapshot().credits;
    s.upgrade();
    expect(s.store.getState().completed).toBe(true);
    expect(s.base.snapshot().credits).toBe(credits - 40);
    s.upgrade();
    expect(s.base.snapshot().credits).toBe(credits - 40);
  } finally {
    s.dispose();
  }
});
it('validates resumable lesson checkpoints without accepting malformed or old progress', () => {
  for (const raw of [
    null,
    { version: 0, lesson: 3 },
    { version: 1, lesson: -1 },
    { version: 1, lesson: 2.5 },
    { version: 1, lesson: 9 },
  ])
    expect(parseTutorialProgress(raw)).toBe(0);
  expect(parseTutorialProgress({ version: 1, lesson: 8 })).toBe(8);
});
