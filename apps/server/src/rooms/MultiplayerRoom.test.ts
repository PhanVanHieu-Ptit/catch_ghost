import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Client, type Room } from '@colyseus/sdk';
import { multiplayerTuning } from '@da-hanh/content';
import {
  MULTIPLAYER_ROOM,
  MULTIPLAYER_VERSION,
  type LobbyAction,
  type LobbyReceipt,
  type PlayerSession,
  type SafetyCommand,
  type SafetyState,
  type SafetyReceipt,
} from '@da-hanh/protocol';
import {
  PROTOCOL_VERSION,
  type MatchState,
  type MissionAction,
  type MissionReceipt,
  type TeamAction,
  type TeamReceipt,
} from '@da-hanh/shared';
import { applyStatePatches } from '@da-hanh/game-core';
import type { RoomKeyframe, RoomDelta } from '@da-hanh/shared';
import { createGameServer, listen } from '../server.js';

let server: ReturnType<typeof createGameServer>;
const testTuning = {
  ...multiplayerTuning,
  readyCountdownSeconds: 0.25,
  reconnectSeconds: 1,
  abandonedRoomSeconds: 1.5,
  idleRoomSeconds: 4,
  resultsSeconds: 1.5,
};
let endpoint: string;
beforeEach(async () => {
  server = createGameServer(false, undefined, testTuning);
  await listen(server, 0, '127.0.0.1');
  const address = server.transport.server!.address();
  if (!address || typeof address === 'string') throw new Error('Missing listener');
  endpoint = `http://127.0.0.1:${address.port}`;
});
afterEach(async () => {
  await server.gracefullyShutdown(false);
});
const version = { protocolVersion: PROTOCOL_VERSION, multiplayerVersion: MULTIPLAYER_VERSION };
async function session(name = 'Investigator'): Promise<PlayerSession> {
  const response = await fetch(`${endpoint}/multiplayer/session`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...version, name }),
  });
  expect(response.status).toBe(200);
  return response.json() as Promise<PlayerSession>;
}
async function list(): Promise<{ rooms: { id: string; code?: string; players: number }[] }> {
  return (await fetch(`${endpoint}/multiplayer/rooms`)).json();
}
function observe(room: Room) {
  room.reconnection.enabled = false;
  let state: MatchState | null = null,
    sequence = 0,
    invalid = 0;
  const lobby: LobbyReceipt[] = [],
    match: MissionReceipt[] = [],
    team: TeamReceipt[] = [];
  const safetyReceipts: SafetyReceipt[] = [];
  let safetyState: SafetyState | null = null;
  room.onMessage<SafetyState>('safety-state', (s) => {
    safetyState = s;
  });
  room.onMessage<SafetyReceipt>('safety-receipt', (r) => safetyReceipts.push(r));
  let snapshotSequence = 0;
  room.onMessage<RoomKeyframe>('room-keyframe', (s) => {
    state = s.state;
    snapshotSequence = s.sequence;
  });
  room.onMessage<RoomDelta>('room-delta', (d) => {
    if (state && d.base === snapshotSequence) {
      state = applyStatePatches(state, d.patches);
      snapshotSequence = d.sequence;
    }
  });
  room.onMessage<TeamReceipt>('team-receipt', (r) => team.push(r));
  room.onMessage('network-pong', () => {});
  room.onMessage('door-receipt', () => {});
  room.onMessage<LobbyReceipt>('lobby-receipt', (r) => lobby.push(r));
  room.onMessage<MissionReceipt>('match-receipt', (r) => match.push(r));
  room.onMessage('network-invalid', () => {
    invalid++;
  });
  return {
    room,
    get safetyState() {
      return safetyState;
    },
    async safety(action: SafetyCommand['action']) {
      const n = ++sequence;
      room.send('safety-command', { roomId: room.roomId, sequence: n, action });
      await vi.waitFor(() => expect(safetyReceipts.some((r) => r.sequence === n)).toBe(true), {
        interval: 10,
      });
      return safetyReceipts.find((r) => r.sequence === n)!;
    },
    get state() {
      if (!state) throw new Error('No state');
      return state;
    },
    get invalid() {
      return invalid;
    },
    async wait(predicate: (s: MatchState) => boolean, timeout = 3000) {
      await vi.waitFor(() => expect(state && predicate(state)).toBe(true), {
        interval: 10,
        timeout,
      });
    },
    async send(action: LobbyAction) {
      const n = ++sequence;
      room.send('lobby-command', {
        roomId: room.roomId,
        sequence: n,
        expectedRevision: state!.revision,
        action,
      });
      await vi.waitFor(() => expect(lobby.some((r) => r.sequence === n)).toBe(true), {
        interval: 10,
      });
      return lobby.find((r) => r.sequence === n)!;
    },
    async team(action: TeamAction) {
      const n = ++sequence;
      room.send('team-command', { roomId: room.roomId, sequence: n, action });
      await vi.waitFor(() => expect(team.some((r) => r.sequence === n)).toBe(true), {
        interval: 10,
      });
      return team.find((r) => r.sequence === n)!;
    },
    async act(action: MissionAction) {
      const n = ++sequence;
      room.send('match-command', {
        missionId: room.roomId,
        sequence: n,
        expectedRevision: state!.mission!.revision,
        action,
      });
      await vi.waitFor(() => expect(match.some((r) => r.sequence === n)).toBe(true), {
        interval: 10,
      });
      return match.find((r) => r.sequence === n)!;
    },
  };
}
async function host(
  visibility: 'private' | 'public' = 'private',
  capacity = 4,
  identity?: PlayerSession,
) {
  const auth = identity ?? (await session());
  const peer = observe(
    await new Client(endpoint).create(MULTIPLAYER_ROOM, {
      ...version,
      token: auth.token,
      visibility,
      capacity,
    }),
  );
  await peer.wait((s) => s.players.length === 1);
  return Object.assign(peer, { auth });
}
async function join(roomId: string, code?: string, identity?: PlayerSession) {
  const auth = identity ?? (await session('Teammate'));
  return observe(
    await new Client(endpoint).joinById(roomId, {
      ...version,
      token: auth.token,
      ...(code ? { code } : {}),
    }),
  );
}
async function soloStart(a: Awaited<ReturnType<typeof host>>) {
  expect((await a.send({ type: 'prepare' })).ok).toBe(true);
  expect((await a.send({ type: 'ready', ready: true })).ok).toBe(true);
  expect((await a.send({ type: 'start' })).ok).toBe(true);
  await a.wait((s) => s.phase === 'Loading');
  expect((await a.act({ type: 'loaded' })).ok).toBe(true);
  await a.wait((s) => s.phase === 'Playing');
}

it('authenticates signed guest sessions, rejects forgery, incompatible versions and duplicate active identity', async () => {
  const auth = await session();
  const a = await host('public', 4, auth);
  try {
    const response = await fetch(`${endpoint}/multiplayer/session`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...version, name: 'Changed', token: auth.token }),
    });
    expect(await response.json()).toEqual(auth);
    await expect(join(a.room.roomId, undefined, auth)).rejects.toThrow();
    await expect(
      new Client(endpoint).joinById(a.room.roomId, { ...version, token: `${auth.token}x` }),
    ).rejects.toThrow();
    await expect(
      new Client(endpoint).joinById(a.room.roomId, {
        ...version,
        multiplayerVersion: 999,
        token: (await session()).token,
      }),
    ).rejects.toThrow();
    expect(a.state.players).toHaveLength(1);
  } finally {
    await a.room.leave();
  }
});
it('lists only public rooms, hides private codes and enforces private invites even for direct room IDs', async () => {
  const a = await host('private');
  let b: ReturnType<typeof observe> | undefined;
  try {
    expect((await list()).rooms.some((r) => r.id === a.room.roomId)).toBe(false);
    await expect(join(a.room.roomId)).rejects.toThrow();
    const code = a.state.code;
    const response = await fetch(`${endpoint}/multiplayer/join`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token: (await session()).token, code }),
    });
    expect(await response.json()).toEqual({ roomId: a.room.roomId });
    b = await join(a.room.roomId, code);
    await a.wait((s) => s.players.length === 2);
    await b.wait((s) => s.players.length === 2);
    expect((await b.send({ type: 'visibility', visibility: 'public' })).error).toBe('host');
    expect((await a.send({ type: 'visibility', visibility: 'public' })).ok).toBe(true);
    const entry = (await list()).rooms.find((r) => r.id === a.room.roomId)!;
    expect(entry.players).toBe(2);
    expect(entry.code).toBeUndefined();
  } finally {
    await b?.room.leave();
    await a.room.leave();
  }
});
it('caps concurrent reservations at four and also respects solo room capacity', async () => {
  const a = await host('public');
  const peers: ReturnType<typeof observe>[] = [];
  try {
    const attempts = await Promise.allSettled(Array.from({ length: 5 }, () => join(a.room.roomId)));
    for (const result of attempts) if (result.status === 'fulfilled') peers.push(result.value);
    expect(peers).toHaveLength(3);
    await a.wait((s) => s.players.length === 4);
    expect((await list()).rooms.some((r) => r.id === a.room.roomId)).toBe(false);
  } finally {
    await Promise.all(peers.map((p) => p.room.leave()));
    await a.room.leave();
  }
  const solo = await host('public', 1);
  await expect(join(solo.room.roomId)).rejects.toThrow();
  await solo.room.leave();
});
it('requires every player ready, resets readiness on preparation changes, cancels countdown and freezes roster', async () => {
  const a = await host('public'),
    b = await join(a.room.roomId);
  try {
    await a.wait((s) => s.players.length === 2);
    await b.wait((s) => s.players.length === 2);
    await a.send({ type: 'prepare' });
    await b.wait((s) => s.phase === 'Preparing');
    expect((await a.send({ type: 'start' })).error).toBe('notReady');
    await a.send({ type: 'ready', ready: true });
    await b.wait((s) => s.players[0]!.ready);
    await b.send({ type: 'character', character: 'researcher' });
    await a.wait((s) => !s.players[0]!.ready);
    expect((await a.send({ type: 'equipment', equipment: ['forged'] })).error).toBe('equipment');
    await a.send({ type: 'ready', ready: true });
    await b.wait((s) => s.players[0]!.ready);
    await b.send({ type: 'ready', ready: true });
    await a.wait((s) => s.players.every((p) => p.ready));
    await a.send({ type: 'start' });
    await b.wait((s) => s.startIn !== null);
    await b.send({ type: 'ready', ready: false });
    await a.wait((s) => s.startIn === null);
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(a.state.phase).toBe('Preparing');
    await b.send({ type: 'ready', ready: true });
    await a.wait((s) => s.players.every((p) => p.ready));
    await a.send({ type: 'start' });
    await a.wait((s) => s.phase === 'Loading');
    await b.wait((s) => s.phase === 'Loading');
    await expect(join(a.room.roomId)).rejects.toThrow();
    expect((await a.send({ type: 'character', character: 'carrier' })).error).toBe('phase');
    expect(a.state.mission!.actors[1]!.character!.roleId).toBe('researcher');
    await a.act({ type: 'loaded' });
    await b.wait((s) => s.mission!.actors[0]!.loaded);
    expect(a.state.phase).toBe('Loading');
    await b.act({ type: 'loaded' });
    await a.wait((s) => s.phase === 'Playing');
  } finally {
    await b.room.leave();
    await a.room.leave();
  }
});
it('rejects forged state and replayed messages without granting authority', async () => {
  const a = await host();
  try {
    a.room.send('lobby-command', {
      roomId: a.room.roomId,
      sequence: 1,
      expectedRevision: a.state.revision,
      action: { type: 'ready', ready: true },
      credits: 999,
    });
    await vi.waitFor(() => expect(a.invalid).toBe(1));
    await soloStart(a);
    a.room.send('match-command', {
      missionId: a.room.roomId,
      sequence: 999,
      expectedRevision: a.state.mission!.revision,
      action: { type: 'move', nodeId: 'archive' },
      position: [99, 99, 99],
    });
    await vi.waitFor(() => expect(a.invalid).toBe(2));
    expect((await a.act({ type: 'move', nodeId: 'archive' })).error).toBe('position');
    expect(a.state.mission!.actors[0]!.nodeId).toBe('entry');
    const command = {
      missionId: a.room.roomId,
      sequence: 10000,
      expectedRevision: a.state.mission!.revision,
      action: { type: 'cancel' },
    };
    a.room.send('match-command', command);
    await a.wait((s) => s.mission!.revision > command.expectedRevision);
    const revision = a.state.mission!.revision;
    a.room.send('match-command', command);
    await vi.waitFor(() => expect(a.invalid).toBe(3));
    expect(a.state.mission!.revision).toBe(revision);
  } finally {
    await a.room.leave();
  }
});
it('reconnects the same authoritative entity and equipment, reserving capacity while disconnected', async () => {
  const a = await host('public', 2),
    b = await join(a.room.roomId);
  let resumed: ReturnType<typeof observe> | undefined;
  try {
    await a.wait((s) => s.players.length === 2);
    const id = b.room.sessionId,
      token = b.room.reconnectionToken;
    b.room.connection.close();
    await a.wait((s) => s.players.find((p) => p.id === id)?.connected === false);
    await expect(join(a.room.roomId)).rejects.toThrow();
    resumed = observe(await new Client(endpoint).reconnect(token));
    await a.wait((s) => s.players.find((p) => p.id === id)?.connected === true);
    expect(resumed.room.sessionId).toBe(id);
    expect(a.state.players).toHaveLength(2);
    expect(a.state.players.find((p) => p.id === id)!.equipment).toEqual(
      multiplayerTuning.defaultEquipment,
    );
  } finally {
    await resumed?.room.leave();
    await a.room.leave();
  }
});
it('migrates lobby host on drop, releases expired sessions and removes empty rooms', async () => {
  const a = await host('public'),
    b = await join(a.room.roomId);
  await b.wait((s) => s.players.length === 2);
  a.room.connection.close();
  await b.wait((s) => s.hostId === b.room.sessionId);
  await b.wait((s) => s.players.length === 1);
  await expect(new Client(endpoint).reconnect(a.room.reconnectionToken)).rejects.toThrow();
  const next = await host('private', 1, a.auth);
  await next.room.leave();
  await b.room.leave();
  await vi.waitFor(async () =>
    expect((await list()).rooms.some((r) => r.id === a.room.roomId)).toBe(false),
  );
  await expect(join(a.room.roomId)).rejects.toThrow();
});
it('continues the mission across all-client drop and reconnect without resetting actor state', async () => {
  const a = await host();
  await soloStart(a);
  const before = a.state.mission!.actors[0]!;
  const token = a.room.reconnectionToken;
  a.room.connection.close();
  await new Promise((resolve) => setTimeout(resolve, 150));
  const resumed = observe(await new Client(endpoint).reconnect(token));
  try {
    await resumed.wait((s) => s.phase === 'Playing');
    expect(resumed.state.mission!.actors[0]).toMatchObject({
      id: before.id,
      nodeId: before.nodeId,
      tokens: before.tokens,
      battery: before.battery,
    });
  } finally {
    await resumed.room.leave();
  }
});
it('runs Loading → Playing → Extracting → Results → Closed with server-owned, single settlement', async () => {
  const a = await host('public');
  await soloStart(a);
  expect((await a.act({ type: 'launch', confirmedRevision: a.state.mission!.revision })).ok).toBe(
    true,
  );
  await a.wait((s) => s.phase === 'Extracting', 5000);
  await a.wait((s) => s.phase === 'Results', 8000);
  expect(a.state.mission!.manifest).toMatchObject({ outcome: 'Withdrawn', returned: 1 });
  expect(a.state.mission!.rewards).toHaveLength(1);
  expect((await a.act({ type: 'task' })).error).toBe('phase');
  await a.wait((s) => s.phase === 'Closed');
  await expect(join(a.room.roomId)).rejects.toThrow();
}, 15000);
it('aborts stuck loading, then expires the results room instead of leaking it', async () => {
  const a = await host();
  await a.send({ type: 'prepare' });
  await a.send({ type: 'ready', ready: true });
  await a.send({ type: 'start' });
  await a.wait((s) => s.phase === 'Loading');
  await a.wait((s) => s.phase === 'Results');
  expect(a.state.mission!.manifest!.outcome).toBe('SystemAbort');
  await a.wait((s) => s.phase === 'Closed');
});

it('expires an idle occupied lobby and removes its invite and identity binding', async () => {
  const a = await host('public');
  await a.wait((s) => s.phase === 'Closed', 5500);
  expect((await list()).rooms.some((r) => r.id === a.room.roomId)).toBe(false);
  await expect(join(a.room.roomId)).rejects.toThrow();
  const next = await host('private', 1, a.auth);
  await next.room.leave();
});
it('cleans up after every socket drops and the reconnection grace expires', async () => {
  const a = await host('public');
  const id = a.room.roomId,
    token = a.room.reconnectionToken;
  a.room.connection.close();
  await vi.waitFor(async () => expect((await list()).rooms.some((r) => r.id === id)).toBe(false), {
    timeout: 3000,
    interval: 30,
  });
  await expect(join(id)).rejects.toThrow();
  await expect(new Client(endpoint).reconnect(token)).rejects.toThrow();
  const next = await host('private', 1, a.auth);
  await next.room.leave();
});

it('replicates authoritative movement, rotation, animation and door versions over the real socket', async () => {
  const a = await host('public', 1);
  try {
    await soloStart(a);
    const id = a.room.sessionId;
    a.room.send('movement-input', {
      roomId: a.room.roomId,
      epoch: a.state.world!.players[id]!.epoch,
      serverTick: a.state.world!.tick,
      inputs: [
        { sequence: 1, moveX: 1, moveZ: 0, yaw: 0.6, pitch: 0.2, sprint: false, crouch: false },
      ],
    });
    await a.wait((s) => s.world!.players[id]!.acknowledgedInput === 1);
    expect(a.state.world!.players[id]!.yaw).toBeCloseTo(0.6);
    expect(a.state.world!.players[id]!.pitch).toBeCloseTo(0.2);
    expect(a.state.world!.players[id]!.position.x).toBeGreaterThan(0);
    const before = a.state.world!.players[id]!.position;
    a.room.send('movement-input', {
      roomId: a.room.roomId,
      epoch: a.state.world!.players[id]!.epoch,
      serverTick: a.state.world!.tick,
      inputs: [{ sequence: 1, moveX: 1, moveZ: 0, yaw: 0, pitch: 0, sprint: true, crouch: false }],
    });
    a.room.send('door-command', {
      roomId: a.room.roomId,
      sequence: 1,
      doorId: 'entry',
      expectedVersion: 0,
      open: false,
    });
    await a.wait((s) => s.world!.doors.entry!.version === 1);
    expect(a.state.world!.players[id]!.position).toEqual(before);
    expect(a.state.world!.doors.entry!.open).toBe(false);
    const invalid = a.invalid;
    a.room.send('movement-input', {
      roomId: a.room.roomId,
      epoch: 0,
      serverTick: 0,
      inventory: ['forged'],
      inputs: [],
    });
    await vi.waitFor(() => expect(a.invalid).toBeGreaterThan(invalid));
    a.room.send('network-ping', { sequence: 42 });
    const tick = a.state.world!.tick;
    a.room.send('network-resync', { roomId: a.room.roomId });
    await a.wait((s) => s.world!.tick > tick);
    expect(a.state.world!.inventories[id]!.equipment).toEqual(multiplayerTuning.defaultEquipment);
  } finally {
    await a.room.leave();
  }
});

it('replicates safe team communication and consensual pair custody over real sockets, including disconnect recovery', async () => {
  const a = await host();
  const b = await join(a.room.roomId, a.state.code);
  try {
    await a.wait((s) => s.players.length === 2);
    await b.wait((s) => s.players.length === 2);
    await a.safety({
      type: 'settings',
      settings: { communication: 'preset', discoverable: false },
    });
    await b.safety({
      type: 'settings',
      settings: { communication: 'preset', discoverable: false },
    });
    expect((await a.send({ type: 'prepare' })).ok).toBe(true);
    await b.wait((s) => s.phase === 'Preparing');
    expect((await a.send({ type: 'ready', ready: true })).ok).toBe(true);
    await b.wait((s) => s.players.find((p) => p.id === a.room.sessionId)!.ready);
    expect((await b.send({ type: 'ready', ready: true })).ok).toBe(true);
    await a.wait((s) => s.players.every((p) => p.ready));
    expect((await a.send({ type: 'start' })).ok).toBe(true);
    await a.wait((s) => s.phase === 'Loading');
    await b.wait((s) => s.phase === 'Loading');
    expect((await a.act({ type: 'loaded' })).ok).toBe(true);
    await b.wait((s) => s.players.find((p) => p.id === a.room.sessionId)!.loaded);
    expect((await b.act({ type: 'loaded' })).ok).toBe(true);
    await a.wait((s) => s.phase === 'Playing');
    await b.wait((s) => s.phase === 'Playing');
    const revision = a.state.mission!.revision;
    expect((await a.safety({ type: 'kick', targetId: b.room.sessionId })).error).toBe('phase');
    expect((await a.team({ type: 'ping', kind: 'danger' })).ok).toBe(true);
    await b.wait((s) =>
      s.cooperation!.signals.some((p) => p.actorId === a.room.sessionId && p.key === 'danger'),
    );
    expect(b.state.cooperation!.signals[0]!.position).toEqual(
      a.state.world!.players[a.room.sessionId]!.position,
    );
    expect(b.state.mission!.revision).toBe(revision);
    expect((await a.team({ type: 'chat', message: 'thanks' })).error).toBe('cooldown');
    expect((await b.team({ type: 'chat', message: 'ready' })).ok).toBe(true);
    await a.wait((s) =>
      s.cooperation!.signals.some((p) => p.actorId === b.room.sessionId && p.key === 'ready'),
    );
    await a.safety({ type: 'mute', targetId: b.room.sessionId, enabled: true });
    await a.wait((s) => !s.cooperation!.signals.some((p) => p.actorId === b.room.sessionId));
    expect(b.state.cooperation!.signals.some((p) => p.actorId === b.room.sessionId)).toBe(true);
    await a.safety({ type: 'mute', targetId: b.room.sessionId, enabled: false });
    await a.wait((s) => s.cooperation!.signals.some((p) => p.actorId === b.room.sessionId));
    b.room.send('team-command', {
      roomId: b.room.roomId,
      sequence: 999999,
      actorId: a.room.sessionId,
      action: { type: 'ping', kind: 'help', position: { x: 999, y: 999, z: 999 } },
    });
    await vi.waitFor(() => expect(b.invalid).toBe(1));
    expect(a.state.cooperation!.signals).toHaveLength(2);
    expect((await a.act({ type: 'move', nodeId: 'platform' })).ok).toBe(true);
    await b.wait((s) => s.mission!.channels.some((c) => c.actorId === a.room.sessionId));
    expect((await b.act({ type: 'move', nodeId: 'platform' })).ok).toBe(true);
    await a.wait((s) => s.mission!.actors.every((p) => p.nodeId === 'platform'));
    await b.wait((s) => s.mission!.actors.every((p) => p.nodeId === 'platform'));
    expect((await a.act({ type: 'pickup', itemId: 'bell' })).ok).toBe(true);
    await b.wait((s) => s.mission!.cargo[0]!.owner === a.room.sessionId);
    expect((await b.act({ type: 'carryJoin', itemId: 'bell' })).ok).toBe(false);
    expect((await a.act({ type: 'carryOffer', itemId: 'bell' })).ok).toBe(true);
    await b.wait((s) => s.mission!.cargo[0]!.carryOffered === true);
    expect((await b.act({ type: 'carryJoin', itemId: 'bell' })).ok).toBe(true);
    await a.wait((s) => s.mission!.cargo[0]!.partnerId === b.room.sessionId);
    expect(a.state.mission!.objectives).toEqual(b.state.mission!.objectives);
    b.room.connection.close();
    await a.wait((s) => s.mission!.cargo[0]!.custody === 'world');
    expect(a.state.mission!.cargo[0]).toMatchObject({ owner: null, partnerId: null });
    const resumed = observe(await new Client(endpoint).reconnect(b.room.reconnectionToken));
    await resumed.wait((s) => s.players.find((p) => p.id === b.room.sessionId)!.connected);
    expect(resumed.state.mission!.cargo.filter((c) => c.id === 'bell')).toHaveLength(1);
    expect(resumed.state.mission!.cargo[0]!.custody).toBe('world');
    await resumed.room.leave();
  } finally {
    await a.room.leave();
    if (b.room.connection.isOpen) await b.room.leave();
  }
}, 20000);

it('enforces privacy, report access, host moderation and session bans at the socket boundary', async () => {
  const a = await host('public');
  const auth = await session('Peer');
  const b = await join(a.room.roomId, undefined, auth);
  try {
    await a.wait((s) => s.players.length === 2);
    await b.wait((s) => s.players.length === 2);
    expect(a.safetyState?.settings.communication).toBe('off');
    expect((await b.safety({ type: 'kick', targetId: a.room.sessionId })).error).toBe('host');
    expect(
      (await b.safety({ type: 'report', targetId: a.room.sessionId, reason: 'griefing' })).ok,
    ).toBe(true);
    await vi.waitFor(() => expect(a.safetyState?.reports).toHaveLength(1));
    expect(b.safetyState?.reports).toEqual([]);
    const response = await fetch(`${endpoint}/multiplayer/rooms`);
    const listing = (await response.json()) as { rooms: { id: string; host: string }[] };
    expect(listing.rooms.find((r) => r.id === a.room.roomId)?.host).toBe('Trạm 13');
    expect((await a.safety({ type: 'kick', targetId: b.room.sessionId })).ok).toBe(true);
    await a.wait((s) => s.players.length === 1);
    await expect(join(a.room.roomId, undefined, auth)).rejects.toThrow();
    await expect(new Client(endpoint).reconnect(b.room.reconnectionToken)).rejects.toThrow();
  } finally {
    if (b.room.connection.isOpen) await b.room.leave();
    await a.room.leave();
  }
});

it('keeps block effective on rejoin and defaults to disabling social signals', async () => {
  const a = await host('public');
  const auth = await session('Peer');
  const b = await join(a.room.roomId, undefined, auth);
  try {
    await a.wait((s) => s.players.length === 2);
    await b.wait((s) => s.players.length === 2);
    await a.safety({ type: 'block', targetId: b.room.sessionId, enabled: true });
    await b.room.leave();
    await a.wait((s) => s.players.length === 1);
    await expect(join(a.room.roomId, undefined, auth)).rejects.toThrow();
    await soloStart(a);
    expect((await a.team({ type: 'chat', message: 'thanks' })).ok).toBe(false);
  } finally {
    if (b.room.connection.isOpen) await b.room.leave();
    await a.room.leave();
  }
});
