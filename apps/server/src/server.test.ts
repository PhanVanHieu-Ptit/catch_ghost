import { afterAll, beforeAll, expect, it } from 'vitest';
import { Client } from '@colyseus/sdk';
import { DIAGNOSTICS_ROOM, healthSchema, pongSchema, protocolErrorSchema } from '@da-hanh/protocol';
import { PROTOCOL_VERSION } from '@da-hanh/shared';
import { createGameServer, listen } from './server.js';

const server = createGameServer(true);
let endpoint: string;
beforeAll(async () => {
  await listen(server, 0, '127.0.0.1');
  const address = server.transport.server?.address();
  if (!address || typeof address === 'string') throw new Error('Missing test listener');
  endpoint = `http://127.0.0.1:${address.port}`;
});
afterAll(async () => {
  await server.gracefullyShutdown(false);
});

it('serves a real versioned HTTP health response', async () => {
  const response = await fetch(`${endpoint}/health`);
  expect(response.status).toBe(200);
  expect(healthSchema.parse(await response.json()).protocolVersion).toBe(PROTOCOL_VERSION);
});

it('round-trips validated messages over WebSocket and rejects untrusted state', async () => {
  const room = await new Client(endpoint).joinOrCreate(DIAGNOSTICS_ROOM);
  try {
    const pong = new Promise<unknown>((resolve) => {
      room.onMessage('pong', resolve);
    });
    room.send('ping', { protocolVersion: PROTOCOL_VERSION, requestId: 'probe-1' });
    expect(pongSchema.parse(await pong).requestId).toBe('probe-1');
    const error = new Promise<unknown>((resolve) => {
      room.onMessage('protocol-error', resolve);
    });
    room.send('ping', { protocolVersion: PROTOCOL_VERSION, requestId: 'probe-2', rewards: 1000 });
    expect(protocolErrorSchema.parse(await error).code).toBe('INVALID_MESSAGE');
  } finally {
    await room.leave();
  }
});
