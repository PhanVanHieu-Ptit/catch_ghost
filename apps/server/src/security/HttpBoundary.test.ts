import { afterAll, beforeAll, expect, it } from 'vitest';
import { request } from 'node:http';
import { Client } from '@colyseus/sdk';
import { CAPTURE_ROOM, INVENTORY_ROOM, MISSION_ROOM } from '@da-hanh/protocol';
import { createGameServer, listen } from '../server.js';

const server = createGameServer(false);
let endpoint: string;
beforeAll(async () => {
  await listen(server, 0, '127.0.0.1');
  const address = server.transport.server!.address();
  if (!address || typeof address === 'string') throw new Error('Missing local listener');
  endpoint = `http://127.0.0.1:${address.port}`;
});
afterAll(async () => {
  await server.gracefullyShutdown(false);
});

it('denies foreign browser origins and oversized HTTP bodies before routing or authentication', async () => {
  expect(
    (await fetch(`${endpoint}/health`, { headers: { Origin: 'https://foreign.example' } })).status,
  ).toBe(403);
  expect(
    (await fetch(`${endpoint}/health`, { headers: { Origin: 'http://localhost:5173' } })).status,
  ).toBe(200);
  expect(
    (
      await fetch(`${endpoint}/multiplayer/session`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ padding: 'x'.repeat(4096) }),
      })
    ).status,
  ).toBe(413);
  const health = await fetch(`${endpoint}/health`);
  expect(health.headers.get('cache-control')).toBe('no-store');
});
it('does not register unauthenticated workbenches or standalone mission rooms outside development', async () => {
  for (const type of [CAPTURE_ROOM, INVENTORY_ROOM, MISSION_ROOM])
    await expect(new Client(endpoint).create(type)).rejects.toThrow();
});
it('rejects foreign-origin upgrade requests and bounds chunked bodies without Content-Length', async () => {
  const upgrade = await new Promise<number>((resolve, reject) => {
    const req = request(
      `${endpoint}/untrusted`,
      {
        headers: { Connection: 'Upgrade', Upgrade: 'websocket', Origin: 'https://foreign.example' },
      },
      (res) => {
        res.resume();
        resolve(res.statusCode ?? 0);
      },
    );
    req.on('error', reject);
    req.end();
  });
  expect(upgrade).toBe(403);
  const body = await new Promise<number>((resolve) => {
    const req = request(
      `${endpoint}/multiplayer/session`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'transfer-encoding': 'chunked' },
      },
      (res) => {
        res.resume();
        resolve(res.statusCode ?? 0);
      },
    );
    req.on('error', () => resolve(0));
    req.write('x'.repeat(4097));
    req.end();
  });
  expect([0, 413]).toContain(body);
});
it('limits sustained HTTP flooding without accepting forged forwarded identities', async () => {
  const responses = await Promise.all(
    Array.from({ length: 130 }, (_, i) =>
      fetch(`${endpoint}/health`, { headers: { 'x-forwarded-for': `192.0.2.${i}` } }),
    ),
  );
  expect(responses.some((r) => r.status === 429)).toBe(true);
});
