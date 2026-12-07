import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { Client, type Room } from '@colyseus/sdk';
import { CAPTURE_ROOM } from '@da-hanh/protocol';
import type { CaptureAction, CaptureSnapshot } from '@da-hanh/shared';
import { createGameServer, listen } from '../server.js';
const server = createGameServer(false);
let endpoint: string;
beforeAll(async () => {
  await listen(server, 0, '127.0.0.1');
  const address = server.transport.server?.address();
  if (!address || typeof address === 'string') throw new Error('Missing listener');
  endpoint = `http://127.0.0.1:${address.port}`;
});
afterAll(async () => {
  await server.gracefullyShutdown(false);
});
function observe(room: Room) {
  room.reconnection.enabled = false;
  let snapshot: CaptureSnapshot | null = null,
    sequence = 0,
    rejected = 0;
  room.onMessage('capture-welcome', () => {});
  room.onMessage<CaptureSnapshot>('capture-snapshot', (s) => {
    snapshot = s;
  });
  room.onMessage('capture-rejected', () => {
    rejected++;
  });
  return {
    room,
    get snapshot(): CaptureSnapshot {
      if (!snapshot) throw new Error('No snapshot yet');
      return snapshot;
    },
    get rejected() {
      return rejected;
    },
    send(action: CaptureAction) {
      room.send('capture-command', {
        sessionId: room.roomId,
        attempt: snapshot!.attempt,
        sequence: ++sequence,
        action,
      });
    },
    async wait(predicate: (snapshot: CaptureSnapshot) => boolean) {
      await vi.waitFor(
        () => {
          expect(snapshot && predicate(snapshot)).toBe(true);
        },
        { timeout: 10000, interval: 30 },
      );
    },
  };
}
it('abrupt socket loss cancels the primary immediately and keeps the other client connected', async () => {
  const a = observe(await new Client(endpoint).create(CAPTURE_ROOM));
  const b = observe(await new Client(endpoint).joinById(a.room.roomId));
  try {
    await a.wait((s) => s.actors.length === 2);
    a.send({ type: 'detect' });
    await b.wait((s) => s.primary === a.room.sessionId);
    a.room.connection.close();
    await b.wait((s) => s.result?.outcome === 'disconnected');
    expect(b.snapshot.actors).toHaveLength(1);
    expect(b.snapshot.result?.reward).toBeNull();
  } finally {
    await a.room.leave();
    await b.room.leave();
  }
});
it('runs all five locks for two real clients; only the primary can seal once and rewards remain pending', async () => {
  const a = observe(await new Client(endpoint).create(CAPTURE_ROOM));
  const b = observe(await new Client(endpoint).joinById(a.room.roomId));
  try {
    await a.wait((s) => s.actors.length === 2);
    await b.wait((s) => s.actors.length === 2);
    a.send({ type: 'detect' });
    await a.wait((s) => s.progress.stage === 'scan');
    a.send({ type: 'scan' });
    await a.wait((s) => s.progress.stage === 'identify');
    a.send({ type: 'identify', speciesId: 'ma-chuong' });
    await a.wait((s) => s.progress.stage === 'stabilize');
    a.send({ type: 'stabilize' });
    await a.wait((s) => s.progress.stage === 'tune');
    await b.wait((s) => s.target !== null);
    for (const actor of [a, b])
      actor.send({
        type: 'adjust',
        frequency: a.snapshot.target!.frequency,
        phase: a.snapshot.target!.phase,
      });
    await a.wait((s) => s.actors.every((actor) => actor.frequency === s.target!.frequency));
    a.send({ type: 'start' });
    await a.wait((s) => s.progress.stage === 'challenge');
    await expect(new Client(endpoint).joinById(a.room.roomId)).rejects.toThrow();
    await a.wait((s) => s.progress.challenge === 'symbols');
    for (const symbol of a.snapshot.target!.symbols) a.send({ type: 'symbol', symbol });
    await a.wait((s) => s.progress.challenge === 'rhythm');
    for (let beat = 0; beat < a.snapshot.rules.rhythmBeats; beat++) {
      if (beat > 0)
        await a.wait((s) => s.time >= s.nextBeatAt! - s.rules.beatSeconds + s.rules.beatWindow * 2);
      a.send({ type: 'beat' });
      await a.wait((s) => s.progress.beats === beat + 1);
    }
    await b.wait((s) => s.progress.challenge === 'cooperative');
    a.send({ type: 'ready' });
    b.send({ type: 'ready' });
    await a.wait((s) => s.progress.stage === 'seal');
    b.send({ type: 'seal' });
    await vi.waitFor(() => expect(b.rejected).toBe(1));
    a.send({ type: 'seal' });
    await a.wait((s) => s.result?.outcome === 'captured');
    await b.wait((s) => s.result?.outcome === 'captured');
    const result = a.snapshot.result;
    a.send({ type: 'seal' });
    await vi.waitFor(() => expect(a.rejected).toBe(1));
    expect(a.snapshot.result).toEqual(result);
    expect(b.snapshot.result).toEqual(result);
    expect(result?.reward?.status).toBe('pending-extraction');
  } finally {
    await a.room.leave();
    await b.room.leave();
  }
}, 45000);
it('supports four operators, rejects forged state and releases a disconnected primary for retry', async () => {
  const first = observe(await new Client(endpoint).create(CAPTURE_ROOM));
  const actors = [first];
  try {
    for (let i = 0; i < 3; i++)
      actors.push(observe(await new Client(endpoint).joinById(first.room.roomId)));
    await first.wait((s) => s.actors.length === 4);
    await expect(new Client(endpoint).joinById(first.room.roomId)).rejects.toThrow();
    first.room.send('capture-command', {
      sessionId: first.room.roomId,
      attempt: 1,
      sequence: 1,
      action: { type: 'seal' },
      rewards: 999,
    });
    await vi.waitFor(() => expect(first.rejected).toBe(1));
    expect(first.snapshot.progress.stage).toBe('detect');
    first.send({ type: 'detect' });
    await actors[1]!.wait((s) => s.primary === first.room.sessionId);
    await first.room.leave();
    const helper = actors[1]!;
    await helper.wait((s) => s.result?.outcome === 'disconnected');
    expect(helper.snapshot.result?.reward).toBeNull();
    await helper.wait((s) => s.time >= s.retryAt);
    helper.send({ type: 'retry' });
    await helper.wait((s) => s.attempt === 2 && s.primary === helper.room.sessionId);
    expect(helper.snapshot.actors).toHaveLength(3);
  } finally {
    for (const a of actors) if (a.room !== first.room) await a.room.leave();
    if (first.room.connection.isOpen) await first.room.leave();
  }
}, 15000);
