import { Server, createEndpoint, createRouter } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import {
  CAPTURE_ROOM,
  DIAGNOSTICS_ROOM,
  INVENTORY_ROOM,
  MISSION_ROOM,
  type HealthResponse,
} from '@da-hanh/protocol';
import { PROTOCOL_VERSION } from '@da-hanh/shared';
import { DiagnosticsRoom } from './rooms/DiagnosticsRoom.js';
import { CaptureRoom } from './rooms/CaptureRoom.js';
import { InventoryRoom } from './rooms/InventoryRoom.js';
import { MissionRoom } from './rooms/MissionRoom.js';

/** A single process, in-memory Colyseus host. Persistence is not configured yet. */
export function createGameServer(diagnosticsEnabled: boolean): Server {
  const server = new Server({
    transport: new WebSocketTransport({ maxPayload: 4096 }),
    gracefullyShutdown: false,
    greet: false,
  });
  server.router = createRouter(
    {
      health: createEndpoint(
        '/health',
        { method: 'GET' },
        async () =>
          ({
            status: 'ok',
            service: 'da-hanh-server',
            protocolVersion: PROTOCOL_VERSION,
          }) satisfies HealthResponse,
      ),
    },
    { openapi: { disabled: true } },
  );
  if (diagnosticsEnabled) server.define(DIAGNOSTICS_ROOM, DiagnosticsRoom);
  server.define(CAPTURE_ROOM, CaptureRoom);
  server.define(INVENTORY_ROOM, InventoryRoom);
  server.define(MISSION_ROOM, MissionRoom);
  return server;
}

export async function listen(server: Server, port: number, host: string): Promise<void> {
  // Attach before listen: Node emits bind failures before the listening callback.
  await new Promise<void>((resolve, reject) => {
    server.transport.server?.once('error', reject);
    void server.listen(port, host).then(() => {
      server.transport.server?.removeListener('error', reject);
      resolve();
    }, reject);
  });
}
