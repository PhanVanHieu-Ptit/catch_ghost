import { Server, createEndpoint, createRouter } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import {
  CAPTURE_ROOM,
  DIAGNOSTICS_ROOM,
  INVENTORY_ROOM,
  MISSION_ROOM,
  MULTIPLAYER_ROOM,
  sessionRequestSchema,
  joinCodeSchema,
  type HealthResponse,
} from '@da-hanh/protocol';
import { PROTOCOL_VERSION } from '@da-hanh/shared';
import { DiagnosticsRoom } from './rooms/DiagnosticsRoom.js';
import { CaptureRoom } from './rooms/CaptureRoom.js';
import { InventoryRoom } from './rooms/InventoryRoom.js';
import { ECONOMY_ROOM } from '@da-hanh/protocol';
import { economyRoom } from './rooms/EconomyRoom.js';
import type { PostgresEconomy } from './persistence/PostgresEconomy.js';
import { MissionRoom } from './rooms/MissionRoom.js';
import { multiplayerTuning, type MultiplayerTuning } from '@da-hanh/content';
import { multiplayerRoom } from './rooms/MultiplayerRoom.js';
import { SessionManager } from './multiplayer/SessionManager.js';
import { RoomDirectory } from './multiplayer/RoomDirectory.js';

/** PostgreSQL persistence is opt-in; without it mission rooms remain explicitly ephemeral. */
export function createGameServer(
  diagnosticsEnabled: boolean,
  persistence?: PostgresEconomy,
  roomTuning: MultiplayerTuning = multiplayerTuning,
): Server {
  const sessions = new SessionManager(roomTuning.sessionTtlSeconds);
  const directory = new RoomDirectory();
  const server = new Server({
    transport: new WebSocketTransport({ maxPayload: 4096 }),
    gracefullyShutdown: false,
    greet: false,
  });
  server.router = createRouter(
    {
      session: createEndpoint(
        '/multiplayer/session',
        { method: 'POST', body: sessionRequestSchema },
        async (ctx) => {
          try {
            return sessions.issue(ctx.body);
          } catch {
            return new Response('Invalid session', { status: 401 });
          }
        },
      ),
      rooms: createEndpoint('/multiplayer/rooms', { method: 'GET' }, async () => ({
        rooms: directory.list(),
      })),
      join: createEndpoint(
        '/multiplayer/join',
        { method: 'POST', body: joinCodeSchema },
        async (ctx) => {
          try {
            sessions.authenticate(ctx.body.token);
            return { roomId: directory.resolve(ctx.body.code) };
          } catch {
            return new Response('Room unavailable', { status: 404 });
          }
        },
      ),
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
  server.define(MULTIPLAYER_ROOM, multiplayerRoom(sessions, directory, roomTuning));
  server.define(CAPTURE_ROOM, CaptureRoom);
  server.define(INVENTORY_ROOM, InventoryRoom);
  if (persistence) {
    server.define(ECONOMY_ROOM, economyRoom(persistence));
    server.define(
      MISSION_ROOM,
      class extends MissionRoom {
        protected override persistence = persistence;
      },
    );
  } else server.define(MISSION_ROOM, MissionRoom);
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
