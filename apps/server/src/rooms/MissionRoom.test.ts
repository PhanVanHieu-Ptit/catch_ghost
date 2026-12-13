import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { Client, type Room } from '@colyseus/sdk';
import { MISSION_ROOM } from '@da-hanh/protocol';
import type { MissionAction, MissionReceipt, MissionSnapshot } from '@da-hanh/shared';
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
  let snapshot: MissionSnapshot | null = null,
    sequence = 0,
    invalid = 0;
  const receipts: MissionReceipt[] = [];
  room.onMessage<MissionSnapshot>('mission-snapshot', (s) => {
    snapshot = s;
  });
  room.onMessage<MissionReceipt>('mission-receipt', (r) => {
    receipts.push(r);
  });
  room.onMessage('mission-invalid', () => {
    invalid++;
  });
  return {
    room,
    receipts,
    get snapshot() {
      if (!snapshot) throw new Error('No snapshot');
      return snapshot;
    },
    get invalid() {
      return invalid;
    },
    async wait(predicate: (s: MissionSnapshot) => boolean, timeout = 5000) {
      await vi.waitFor(() => expect(snapshot && predicate(snapshot)).toBe(true), {
        interval: 20,
        timeout,
      });
    },
    async send(action: MissionAction) {
      const command = {
        missionId: room.roomId,
        sequence: ++sequence,
        expectedRevision: snapshot!.revision,
        action,
      };
      room.send('mission-command', command);
      await vi.waitFor(
        () => expect(receipts.some((r) => r.sequence === command.sequence)).toBe(true),
        { interval: 10 },
      );
      return { command, receipt: receipts.find((r) => r.sequence === command.sequence)! };
    },
  };
}
it('two real clients use server positions, partial extraction and a single replayable settlement', async () => {
  const a = observe(await new Client(endpoint).create(MISSION_ROOM));
  const b = observe(await new Client(endpoint).joinById(a.room.roomId));
  try {
    await a.wait((s) => s.actors.length === 2);
    await b.wait((s) => s.actors.length === 2);
    a.room.send('mission-command', {
      missionId: a.room.roomId,
      sequence: 1,
      expectedRevision: a.snapshot.revision,
      actorId: b.room.sessionId,
      action: { type: 'settle' },
      credits: 999,
    });
    await vi.waitFor(() => expect(a.invalid).toBe(1));
    expect((await a.send({ type: 'prepare' })).receipt.ok).toBe(true);
    await b.wait((s) => s.revision === a.snapshot.revision);
    expect((await a.send({ type: 'ready' })).receipt.ok).toBe(true);
    await b.wait((s) => s.revision === a.snapshot.revision);
    expect((await b.send({ type: 'ready' })).receipt.ok).toBe(true);
    await a.wait((s) => s.actors.every((p) => p.ready));
    expect((await a.send({ type: 'deploy' })).receipt.ok).toBe(true);
    await b.wait((s) => s.phase === 'Loading');
    expect((await a.send({ type: 'loaded' })).receipt.ok).toBe(true);
    await b.wait((s) => s.revision === a.snapshot.revision);
    expect((await b.send({ type: 'loaded' })).receipt.ok).toBe(true);
    await a.wait((s) => s.phase === 'Exploring');
    expect((await b.send({ type: 'move', nodeId: 'platform' })).receipt.ok).toBe(true);
    await a.wait((s) => s.actors.find((p) => p.id === b.room.sessionId)?.nodeId === 'platform');
    expect((await a.send({ type: 'launch', confirmedRevision: null })).receipt.error).toBe(
      'confirmation',
    );
    const launch = await a.send({ type: 'launch', confirmedRevision: a.snapshot.revision });
    expect(launch.receipt.ok).toBe(true);
    await a.wait((s) => s.phase === 'Settlement', 10000);
    expect(a.snapshot.manifest).toMatchObject({ outcome: 'Withdrawn', returned: 1 });
    expect(a.snapshot.manifest!.players.find((p) => p.id === b.room.sessionId)?.status).toBe(
      'LeftBehind',
    );
    const rewards = a.snapshot.rewards;
    const settle = await a.send({ type: 'settle' });
    a.room.send('mission-command', settle.command);
    await vi.waitFor(() =>
      expect(a.receipts.filter((r) => r.sequence === settle.command.sequence)).toHaveLength(2),
    );
    expect(a.snapshot.rewards).toEqual(rewards);
    expect(a.snapshot.rewards.find((r) => r.playerId === b.room.sessionId)!.credits).toBe(0);
  } finally {
    await a.room.leave();
    await b.room.leave();
  }
}, 20000);
it('unexpected socket loss resets readiness and reconnects the same entity during grace', async () => {
  const a = observe(await new Client(endpoint).create(MISSION_ROOM));
  const b = observe(await new Client(endpoint).joinById(a.room.roomId));
  try {
    await a.wait((s) => s.actors.length === 2);
    await b.wait((s) => s.actors.length === 2);
    // Closing the transport is an unexpected drop, not a voluntary Leave command.
    b.room.connection.close();
    await a.wait((s) => s.actors.find((p) => p.id === b.room.sessionId)?.connected === false);
    expect(a.snapshot.actors.find((p) => p.id === b.room.sessionId)).toMatchObject({
      status: 'Active',
      nodeId: 'entry',
      ready: false,
    });
    const rejoined = observe(await new Client(endpoint).reconnect(b.room.reconnectionToken));
    await a.wait((s) => s.actors.find((p) => p.id === b.room.sessionId)?.connected === true);
    expect(rejoined.room.sessionId).toBe(b.room.sessionId);
    expect(a.snapshot.actors).toHaveLength(2);
    await rejoined.room.leave();
    await a.wait((s) => s.actors.length === 1);
    expect((await a.send({ type: 'prepare' })).receipt.ok).toBe(true);
    expect((await a.send({ type: 'ready' })).receipt.ok).toBe(true);
    expect((await a.send({ type: 'deploy' })).receipt.ok).toBe(true);
  } finally {
    await a.room.leave();
  }
});
it('owns character profiles, validates upgrades and locks edits after Deploy for real network clients', async () => {
  const a = observe(await new Client(endpoint).create(MISSION_ROOM));
  try {
    await a.wait((s) => s.actors.length === 1);
    expect(a.snapshot.characters?.[a.room.sessionId]?.xp).toBe(0);
    a.room.send('mission-command', {
      missionId: a.room.roomId,
      sequence: 1,
      expectedRevision: a.snapshot.revision,
      action: { type: 'character', action: { type: 'selectRole', roleId: 'researcher', xp: 999 } },
    });
    await vi.waitFor(() => expect(a.invalid).toBe(1));
    expect(
      (await a.send({ type: 'character', action: { type: 'selectRole', roleId: 'researcher' } }))
        .receipt.ok,
    ).toBe(true);
    await a.wait((s) => s.actors[0]?.character?.roleId === 'researcher');
    expect(
      (
        await a.send({
          type: 'character',
          action: { type: 'upgradeSkill', skillId: 'researcher.practice' },
        })
      ).receipt.error,
    ).toBe('points');
    expect(a.snapshot.characters?.[a.room.sessionId]?.credits).toBe(0);
    await a.send({ type: 'prepare' });
    await a.send({ type: 'ready' });
    await a.send({ type: 'character', action: { type: 'selectRole', roleId: 'carrier' } });
    await a.wait((s) => s.actors[0]?.ready === false);
    await a.send({ type: 'ready' });
    await a.send({ type: 'deploy' });
    expect(
      (await a.send({ type: 'character', action: { type: 'selectRole', roleId: 'technician' } }))
        .receipt.error,
    ).toBe('phase');
    expect(a.snapshot.actors[0]?.character?.roleId).toBe('carrier');
  } finally {
    await a.room.leave();
  }
});
it('starts the actual mission selected at the base and rejects unknown room definitions', async () => {
  const room = observe(
    await new Client(endpoint).create(MISSION_ROOM, { definitionId: 'research' }),
  );
  try {
    await room.wait((s) => s.definition.id === 'research');
    expect(room.snapshot.definition.id).toBe('research');
    await expect(
      new Client(endpoint).create(MISSION_ROOM, { definitionId: 'forged' }),
    ).rejects.toThrow();
  } finally {
    await room.room.leave();
  }
});
it('snapshots custom rules for two real clients and prevents switching to a rewarded contract', async () => {
  const a = observe(
    await new Client(endpoint).create(MISSION_ROOM, {
      modeId: 'custom',
      custom: { missionId: 'research', deadlineSeconds: 120, hazards: false },
    }),
  );
  const b = observe(await new Client(endpoint).joinById(a.room.roomId, { modeId: 'standard' }));
  try {
    await a.wait((s) => s.actors.length === 2);
    await b.wait((s) => s.actors.length === 2);
    expect(a.snapshot.gameMode?.definition).toMatchObject({
      id: 'custom',
      gameplay: { deadlineSeconds: 120, hazards: false },
      rewards: { economy: false, progression: false },
    });
    expect(b.snapshot.gameMode).toEqual(a.snapshot.gameMode);
    await a.send({ type: 'prepare' });
    await b.wait((s) => s.phase === 'Preparing');
    expect(
      (await a.send({ type: 'configure', definitionId: 'collection', difficulty: 'unstable' }))
        .receipt.error,
    ).toBe('invalid');
    await a.send({ type: 'ready' });
    await b.wait((s) => s.actors.some((p) => p.ready));
    await b.send({ type: 'ready' });
    await a.wait((s) => s.actors.every((p) => p.ready));
    await a.send({ type: 'deploy' });
    await b.wait((s) => s.phase === 'Loading');
    await a.send({ type: 'loaded' });
    await b.wait((s) => s.actors.some((p) => p.loaded));
    await b.send({ type: 'loaded' });
    await a.wait((s) => s.phase === 'Exploring');
    await a.send({ type: 'launch', confirmedRevision: a.snapshot.revision });
    await a.wait((s) => s.phase === 'Settlement', 10000);
    expect(a.snapshot.rewards.every((r) => r.credits === 0 && r.research === 0)).toBe(true);
    expect(Object.values(a.snapshot.characters ?? {}).every((p) => p.xp === 0)).toBe(true);
  } finally {
    await a.room.leave();
    await b.room.leave();
  }
}, 20000);
it('rejects unsupported online story, invalid custom bounds and custom reward injection', async () => {
  await expect(
    new Client(endpoint).create(MISSION_ROOM, {
      modeId: 'story',
      definitionId: 'chapter-06-mission-2',
    }),
  ).rejects.toThrow();
  await expect(
    new Client(endpoint).create(MISSION_ROOM, {
      modeId: 'custom',
      custom: { missionId: 'research', deadlineSeconds: 1, hazards: false },
    }),
  ).rejects.toThrow();
  await expect(
    new Client(endpoint).create(MISSION_ROOM, {
      modeId: 'custom',
      custom: {
        missionId: 'research',
        deadlineSeconds: 120,
        hazards: false,
        rewards: { economy: true },
      },
    }),
  ).rejects.toThrow();
});
