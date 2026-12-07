import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { Client, type Room } from '@colyseus/sdk';
import { INVENTORY_ROOM } from '@da-hanh/protocol';
import type { InventoryAction, InventoryReceipt, InventorySnapshot } from '@da-hanh/shared';
import { createGameServer, listen } from '../server.js';
const server = createGameServer(false);
let endpoint: string;
beforeAll(async () => {
  await listen(server, 0, '127.0.0.1');
  const address = server.transport.server?.address();
  if (!address || typeof address === 'string') throw new Error('No listener');
  endpoint = `http://127.0.0.1:${address.port}`;
});
afterAll(async () => {
  await server.gracefullyShutdown(false);
});
function observe(room: Room) {
  room.reconnection.enabled = false;
  let snapshot: InventorySnapshot | null = null,
    sequence = 0,
    invalid = 0;
  const receipts: InventoryReceipt[] = [];
  room.onMessage('inventory-welcome', () => {});
  room.onMessage<InventorySnapshot>('inventory-snapshot', (s) => {
    snapshot = s;
  });
  room.onMessage<InventoryReceipt>('inventory-receipt', (r) => {
    receipts.push(r);
  });
  room.onMessage('inventory-invalid', () => {
    invalid++;
  });
  return {
    room,
    receipts,
    get invalid() {
      return invalid;
    },
    get snapshot() {
      if (!snapshot) throw new Error('No snapshot');
      return snapshot;
    },
    send(action: InventoryAction, revision = snapshot!.revision) {
      const command = {
        sessionId: room.roomId,
        sequence: ++sequence,
        expectedRevision: revision,
        action,
      };
      room.send('inventory-command', command);
      return command;
    },
    async wait(predicate: (s: InventorySnapshot) => boolean) {
      await vi.waitFor(() => expect(snapshot && predicate(snapshot)).toBe(true), {
        timeout: 5000,
        interval: 20,
      });
    },
  };
}
it('two real clients cannot forge ownership; competing pickups and duplicate transfers conserve one instance', async () => {
  const a = observe(await new Client(endpoint).create(INVENTORY_ROOM));
  const b = observe(await new Client(endpoint).joinById(a.room.roomId));
  try {
    await a.wait((s) => s.actors.length === 2);
    await b.wait((s) => s.actors.length === 2);
    const item = a.snapshot.items.find(
      (i) =>
        i.definitionId === 'anomaly-scanner' &&
        i.location.kind !== 'world' &&
        i.location.actorId === a.room.sessionId,
    )!;
    a.room.send('inventory-command', {
      sessionId: a.room.roomId,
      sequence: 1,
      expectedRevision: a.snapshot.revision,
      actorId: b.room.sessionId,
      action: { type: 'use', itemId: item.id },
    });
    await vi.waitFor(() => expect(a.invalid).toBe(1));
    b.send({
      type: 'move',
      itemId: item.id,
      quantity: 1,
      to: { kind: 'backpack', actorId: b.room.sessionId, index: 8 },
    });
    await vi.waitFor(() => expect(b.receipts.at(-1)?.error).toBe('ownership'));
    a.send({ type: 'move', itemId: item.id, quantity: 1, to: { kind: 'world' } });
    await a.wait((s) => s.items.find((i) => i.id === item.id)?.location.kind === 'world');
    await b.wait((s) => s.revision === a.snapshot.revision);
    const revision = a.snapshot.revision;
    a.send(
      {
        type: 'move',
        itemId: item.id,
        quantity: 1,
        to: { kind: 'backpack', actorId: a.room.sessionId, index: 1 },
      },
      revision,
    );
    b.send(
      {
        type: 'move',
        itemId: item.id,
        quantity: 1,
        to: { kind: 'backpack', actorId: b.room.sessionId, index: 8 },
      },
      revision,
    );
    await vi.waitFor(() =>
      expect([...a.receipts, ...b.receipts].filter((r) => r.revision > revision)).toHaveLength(2),
    );
    expect(
      [...a.receipts, ...b.receipts].filter((r) => r.ok && r.revision > revision),
    ).toHaveLength(1);
    await a.wait((s) => s.revision > revision);
    await b.wait((s) => s.revision === a.snapshot.revision);
    const current = a.snapshot.items.find((i) => i.id === item.id)!;
    expect(a.snapshot.items.filter((i) => i.id === item.id)).toHaveLength(1);
    expect(current.originAccountId).toBe(a.room.sessionId);
    const winner =
      current.location.kind !== 'world' && current.location.actorId === a.room.sessionId ? a : b;
    const other = winner === a ? b : a;
    const command = winner.send({
      type: 'move',
      itemId: item.id,
      quantity: 1,
      to: { kind: 'backpack', actorId: other.room.sessionId, index: 9 },
    });
    await other.wait((s) =>
      s.items.some(
        (i) =>
          i.id === item.id &&
          i.location.kind === 'backpack' &&
          i.location.actorId === other.room.sessionId &&
          i.location.index === 9,
      ),
    );
    winner.room.send('inventory-command', command);
    await vi.waitFor(() =>
      expect(winner.receipts.filter((r) => r.sequence === command.sequence)).toHaveLength(2),
    );
    expect(other.snapshot.items.filter((i) => i.id === item.id)).toHaveLength(1);
    expect(other.snapshot.items.find((i) => i.id === item.id)?.battery).toBe(100);
    await other.room.leave();
    await winner.wait((s) => s.items.find((i) => i.id === item.id)?.location.kind === 'world');
    expect(winner.snapshot.items.find((i) => i.id === item.id)?.originAccountId).toBe(
      a.room.sessionId,
    );
  } finally {
    await a.room.leave();
    await b.room.leave();
  }
});
