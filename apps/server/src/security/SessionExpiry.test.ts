import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { Client } from '@colyseus/sdk';
import { multiplayerTuning } from '@da-hanh/content';
import { MULTIPLAYER_ROOM, MULTIPLAYER_VERSION, type PlayerSession } from '@da-hanh/protocol';
import { PROTOCOL_VERSION } from '@da-hanh/shared';
import { createGameServer, listen } from '../server.js';

const server = createGameServer(false, undefined, { ...multiplayerTuning, sessionTtlSeconds: 0.5 });
let endpoint: string;
beforeAll(async () => {
  await listen(server, 0, '127.0.0.1');
  const a = server.transport.server!.address();
  if (!a || typeof a === 'string') throw new Error('Missing listener');
  endpoint = `http://127.0.0.1:${a.port}`;
});
afterAll(async () => {
  await server.gracefullyShutdown(false);
});
it('ends a live socket when its signed guest session expires and denies reuse or reconnect', async () => {
  const version = { protocolVersion: PROTOCOL_VERSION, multiplayerVersion: MULTIPLAYER_VERSION };
  const response = await fetch(`${endpoint}/multiplayer/session`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...version, name: 'Guest' }),
  });
  const auth = (await response.json()) as PlayerSession;
  const room = await new Client(endpoint).create(MULTIPLAYER_ROOM, {
    ...version,
    token: auth.token,
  });
  room.reconnection.enabled = false;
  room.onMessage('room-keyframe', () => {});
  room.onMessage('room-delta', () => {});
  room.onMessage('safety-state', () => {});
  const reconnect = room.reconnectionToken;
  await vi.waitFor(() => expect(room.connection.isOpen).toBe(false), { timeout: 3000 });
  await expect(new Client(endpoint).reconnect(reconnect)).rejects.toThrow();
  await expect(
    new Client(endpoint).create(MULTIPLAYER_ROOM, { ...version, token: auth.token }),
  ).rejects.toThrow();
});
