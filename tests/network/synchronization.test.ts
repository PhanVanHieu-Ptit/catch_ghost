import { describe, expect, it } from 'vitest';
import { multiplayerTuning } from '../../packages/content/src/multiplayer.js';
import { RoomController } from '../../apps/server/src/multiplayer/RoomController.js';
import {
  ReplicationStream,
  interestedState,
} from '../../apps/server/src/multiplayer/Replication.js';
import { NetworkSynchronization } from '../../apps/client/src/networking/NetworkSynchronization.js';
import { inputBatchSchema, doorCommandSchema } from '../../packages/protocol/src/network.js';
import {
  applyStatePatches,
  diffState,
  interpolatePose,
  neutralInput,
  poseDistance,
} from '../../packages/game-core/src/network.js';
import type {
  MatchState,
  InputBatch,
  RoomDelta,
  RoomKeyframe,
} from '../../packages/shared/src/index.js';
import { SimulatedLink } from './SimulatedLink.js';

function match(count = 2) {
  const controller = new RoomController('test', 'ABCDEFGH', 'private', 4, {
    ...multiplayerTuning,
    readyCountdownSeconds: 0.001,
  });
  for (let i = 0; i < count; i++) controller.join(`p${i}`, `Player ${i}`);
  let sequence = 0;
  const lobby = (id: string, action: Parameters<RoomController['command']>[1]['action']) => {
    expect(
      controller.command(id, {
        roomId: 'test',
        sequence: ++sequence,
        expectedRevision: controller.snapshot().revision,
        action,
      }).ok,
    ).toBe(true);
  };
  lobby('p0', { type: 'prepare' });
  for (let i = 0; i < count; i++) lobby(`p${i}`, { type: 'ready', ready: true });
  lobby('p0', { type: 'start' });
  controller.step(1 / 30);
  const command = (id: string, action: Parameters<RoomController['match']>[1]['action']) =>
    controller.match(id, {
      missionId: 'test',
      sequence: ++sequence,
      expectedRevision: controller.snapshot().mission!.revision,
      action,
    });
  for (let i = 0; i < count; i++) expect(command(`p${i}`, { type: 'loaded' }).ok).toBe(true);
  return { controller, command };
}
type Packet =
  | { actor: number; type: 'input'; batch: InputBatch }
  | { actor: number; type: 'resync' }
  | { actor: number; type: 'keyframe'; frame: RoomKeyframe }
  | { actor: number; type: 'delta'; delta: RoomDelta };

describe('authoritative network simulation', () => {
  for (const seed of [12345, 2042, 13])
    for (const profile of [
      { rtt: 0, jitter: 0, loss: 0, duplicate: 0 },
      { rtt: 100, jitter: 20, loss: 0.02, duplicate: 0.02 },
      { rtt: 200, jitter: 50, loss: 0.02, duplicate: 0.05 },
      { rtt: 400, jitter: 100, loss: 0.1, duplicate: 0.1 },
    ])
      it(`converges with 4 peers, seed ${seed}, RTT ${profile.rtt} ms, jitter ${profile.jitter} ms, loss ${profile.loss * 100}%`, () => {
        const { controller } = match(4);
        let now = 1,
          simulationAt = 1,
          snapshotAt = 1,
          maximumX = 0;
        const link = new SimulatedLink<Packet>(profile, seed);
        const streams = Array.from({ length: 4 }, () => new ReplicationStream());
        const clients = streams.map((stream, actor) => {
          const client = new NetworkSynchronization(() => now);
          client.playerId = `p${actor}`;
          const initial = stream.next(controller.snapshot(), `p${actor}`, 0);
          if (initial.type !== 'room-keyframe') throw new Error('Expected keyframe');
          client.keyframe(initial.payload);
          client.enable(true);
          return client;
        });
        for (now = 11; now < 12000; now += 10) {
          for (const [actor, client] of clients.entries()) {
            client.setControls({
              ...neutralInput(),
              moveX: now < 2000 ? 1 : now < 4000 ? -1 : 0,
              yaw: actor * 0.3,
              pitch: 0.1,
            });
            client.pump(
              (batch) => {
                client.measure('tx', 'movement-input', batch);
                link.send(now, { actor, type: 'input', batch });
              },
              () => link.send(now, { actor, type: 'resync' }),
            );
          }
          link.drain(now, (packet) => {
            const client = clients[packet.actor]!;
            if (packet.type === 'input') {
              const parsed = inputBatchSchema.safeParse(packet.batch);
              if (parsed.success) controller.input(`p${packet.actor}`, parsed.data);
            } else if (packet.type === 'resync') streams[packet.actor]!.reset();
            else if (packet.type === 'keyframe') {
              client.measure('rx', 'room-keyframe', packet.frame);
              client.keyframe(packet.frame);
            } else {
              client.measure('rx', 'room-delta', packet.delta);
              client.delta(packet.delta, () =>
                link.send(now, { actor: packet.actor, type: 'resync' }),
              );
            }
          });
          while (now - simulationAt >= 1000 / 30) {
            controller.step(1 / 30);
            simulationAt += 1000 / 30;
          }
          maximumX = Math.max(maximumX, controller.snapshot().world!.players.p0!.position.x);
          if (now - snapshotAt >= 100) {
            snapshotAt = now;
            for (let actor = 0; actor < clients.length; actor++) {
              const message = streams[actor]!.next(controller.snapshot(), `p${actor}`, now / 1000);
              link.send(
                now,
                message.type === 'room-keyframe'
                  ? { actor, type: 'keyframe', frame: message.payload }
                  : { actor, type: 'delta', delta: message.payload },
              );
            }
          }
        }
        expect(maximumX).toBeGreaterThan(1);
        for (const [actor, client] of clients.entries()) {
          expect(
            poseDistance(client.predicted!, controller.snapshot().world!.players[`p${actor}`]!),
          ).toBeLessThan(0.03);
          expect(client.metrics.getState().pendingInputs).toBeLessThanOrEqual(
            multiplayerTuning.maxPendingInputs,
          );
          expect(client.metrics.getState().incomingBytes).toBeGreaterThan(0);
          expect(client.state!.mission!.cargo).toEqual(controller.snapshot().mission!.cargo);
        }
        if (profile.loss) {
          expect(link.dropped).toBeGreaterThan(0);
          expect(clients.some((c) => c.metrics.getState().resyncs > 0)).toBe(true);
        }
        controller.dispose();
      });
});

it('bounds movement by server time despite duplicate inputs, sequence floods, and forged state', () => {
  const { controller } = match(1);
  const batch: InputBatch = {
    roomId: 'test',
    epoch: 0,
    serverTick: controller.snapshot().world!.tick,
    inputs: Array.from({ length: 8 }, (_, i) => ({ ...neutralInput(i + 1), moveX: 1 })),
  };
  for (let i = 0; i < 100; i++) controller.input('p0', batch);
  controller.step(1 / 30);
  expect(controller.snapshot().world!.players.p0!.position.x).toBeCloseTo(
    multiplayerTuning.movementSpeed / 30,
  );
  expect(inputBatchSchema.safeParse({ ...batch, reward: 999, inventory: [] }).success).toBe(false);
  expect(
    inputBatchSchema.safeParse({ ...batch, inputs: [{ ...neutralInput(9), moveX: Infinity }] })
      .success,
  ).toBe(false);
  expect(
    inputBatchSchema.safeParse({ ...batch, inputs: [{ ...neutralInput(9), position: { x: 100 } }] })
      .success,
  ).toBe(false);
  for (let i = 0; i < 20; i++) controller.step(1 / 30);
  expect(controller.snapshot().world!.players.p0!.position.x).toBeCloseTo(
    (8 * multiplayerTuning.movementSpeed) / 30,
  );
  controller.dispose();
});
it('uses custody versions, one owner, preserved drop pose and rejects pre-disconnect inputs', () => {
  const { controller, command } = match();
  for (const id of ['p0', 'p1']) {
    expect(command(id, { type: 'move', nodeId: 'platform' }).ok).toBe(true);
  }
  for (let i = 0; i < 100; i++) controller.step(1 / 30);
  expect(command('p0', { type: 'pickup', itemId: 'bell' }).ok).toBe(true);
  expect(command('p1', { type: 'pickup', itemId: 'bell' }).ok).toBe(false);
  const before = controller.snapshot().world!.players.p0!;
  const item = controller.snapshot().world!.artifacts.bell!;
  expect(item.owner).toBe('p0');
  expect(controller.snapshot().world!.inventories.p0!.cargo).toEqual(['bell']);
  controller.disconnect('p0');
  expect(controller.snapshot().world!.artifacts.bell!.owner).toBeNull();
  expect(controller.snapshot().world!.artifacts.bell!.position.x).toBe(before.position.x);
  expect(controller.reconnect('p0')).toBe(true);
  expect(
    controller.input('p0', {
      roomId: 'test',
      epoch: before.epoch,
      serverTick: controller.snapshot().world!.tick,
      inputs: [{ ...neutralInput(1), moveX: 1 }],
    }),
  ).toBe(false);
  const after = controller.snapshot().world!.players.p0!;
  expect(after.position).toEqual(before.position);
  expect(after.epoch).toBeGreaterThan(before.epoch);
  expect(controller.snapshot().world!.inventories.p0!.cargo).toEqual([]);
  controller.dispose();
});
it('replicates doors atomically, rejects duplicates/stale versions, and sweeps the closed partition', () => {
  const { controller } = match(1);
  const door = { roomId: 'test', doorId: 'entry', sequence: 1, expectedVersion: 0, open: false };
  expect(doorCommandSchema.safeParse({ ...door, actorId: 'p1' }).success).toBe(false);
  expect(controller.door('p0', door)).toBe(true);
  expect(controller.door('p0', door)).toBe(false);
  expect(controller.door('p0', { ...door, sequence: 2 })).toBe(false);
  for (let i = 1; i <= 60; i++) {
    controller.input('p0', {
      roomId: 'test',
      epoch: 0,
      serverTick: controller.snapshot().world!.tick,
      inputs: [{ ...neutralInput(i), moveZ: -1 }],
    });
    controller.step(1 / 30);
  }
  expect(controller.snapshot().world!.players.p0!.position.z).toBeGreaterThanOrEqual(0.35);
  expect(controller.door('p0', { ...door, sequence: 3, expectedVersion: 1, open: true })).toBe(
    true,
  );
  controller.dispose();
});
it('detects baseline gaps, ignores stale/duplicate snapshots, recovers a full frame, and freezes on prolonged silence', () => {
  const { controller } = match(1);
  let now = 1,
    resyncs = 0;
  const client = new NetworkSynchronization(() => now);
  client.playerId = 'p0';
  client.keyframe({ sequence: 1, state: controller.snapshot() });
  const before = client.state;
  expect(client.delta({ roomId: 'test', sequence: 3, base: 2, patches: [] }, () => resyncs++)).toBe(
    false,
  );
  expect(resyncs).toBe(1);
  expect(client.state).toBe(before);
  now = 600;
  client.keyframe({ sequence: 4, state: controller.snapshot() });
  expect(client.keyframe({ sequence: 1, state: controller.snapshot() })).toBe(false);
  now = 2500;
  client.pump(
    () => {},
    () => resyncs++,
  );
  expect(client.metrics.getState().stale).toBe(true);
  expect(resyncs).toBe(2);
  controller.dispose();
});
it('removes out-of-interest spatial entities, hydrates on entry and sends a smaller delta for a pose update', () => {
  const { controller } = match(1),
    initial = controller.snapshot();
  expect(Object.keys(initial.world!.ghosts)).toHaveLength(1);
  expect(Object.keys(interestedState(initial, 'p0').world!.ghosts)).toHaveLength(0);
  const stream = new ReplicationStream();
  stream.next(initial, 'p0', 0);
  controller.input('p0', {
    roomId: 'test',
    epoch: 0,
    serverTick: controller.snapshot().world!.tick,
    inputs: [{ ...neutralInput(1), moveX: 1 }],
  });
  controller.step(1 / 30);
  const frame = stream.next(controller.snapshot(), 'p0', 0.1);
  expect(frame.type).toBe('room-delta');
  expect(JSON.stringify(frame).length).toBeLessThan(JSON.stringify(initial).length);
  const me = initial.world!.players.p0!,
    ghost = Object.values(initial.world!.ghosts)[0]!;
  const near: MatchState = {
    ...initial,
    world: { ...initial.world!, players: { p0: { ...me, position: ghost.position } } },
  };
  expect(Object.keys(interestedState(near, 'p0').world!.ghosts)).toHaveLength(1);
  expect(applyStatePatches(initial, diffState(initial, near))).toEqual(near);
  expect(() => applyStatePatches({}, [{ path: ['__proto__', 'polluted'], value: true }])).toThrow();
  const pose = interpolatePose(
    { position: { x: 0, y: 0, z: 0 }, yaw: 3.1, pitch: 0 },
    { position: { x: 2, y: 0, z: 0 }, yaw: -3.1, pitch: 1 },
    0.5,
  );
  expect(pose.position.x).toBe(1);
  expect(Math.abs(pose.yaw)).toBeCloseTo(Math.PI);
  controller.dispose();
});

it('rejects expired/future movement and clears queued commands on authoritative travel', () => {
  const { controller, command } = match(1);
  const old = {
    roomId: 'test',
    epoch: 0,
    serverTick: controller.snapshot().world!.tick,
    inputs: [{ ...neutralInput(1), moveX: 1 }],
  };
  for (let i = 0; i < 100; i++) controller.step(1 / 30);
  expect(controller.input('p0', old)).toBe(false);
  expect(controller.input('p0', { ...old, serverTick: 999999 })).toBe(false);
  const current = { ...old, serverTick: controller.snapshot().world!.tick };
  expect(controller.input('p0', current)).toBe(true);
  expect(command('p0', { type: 'move', nodeId: 'platform' }).ok).toBe(true);
  for (let i = 0; i < 100; i++) controller.step(1 / 30);
  expect(controller.snapshot().world!.players.p0!.epoch).toBe(1);
  expect(
    controller.input('p0', { ...current, serverTick: controller.snapshot().world!.tick }),
  ).toBe(false);
  controller.dispose();
});
it('drives the real AI and anomaly on the server and replicates capture → escrow → extraction → immutable rewards', () => {
  const { controller, command } = match(1);
  const tick = (seconds: number) => {
    for (let i = 0; i < Math.ceil(seconds * 30); i++) controller.step(1 / 30);
  };
  const act = (action: Parameters<typeof command>[1]) =>
    expect(command('p0', action).ok, JSON.stringify(action)).toBe(true);
  const move = (nodeId: string) => {
    act({ type: 'move', nodeId });
    tick(3);
  };
  const start = controller.snapshot().world!.anomaly.value;
  tick(4);
  expect(Object.values(controller.snapshot().world!.ghosts)[0]!.state).not.toBe('Dormant');
  expect(controller.snapshot().world!.anomaly.value).toBeGreaterThan(start);
  move('platform');
  act({ type: 'pickup', itemId: 'bell' });
  move('entry');
  act({ type: 'deposit', itemId: 'bell' });
  tick(3);
  move('platform');
  move('ghost');
  const capture = (action: Parameters<typeof command>[1] & { type: 'capture' }) => act(action);
  const c = (action: Extract<Parameters<typeof command>[1], { type: 'capture' }>['action']) =>
    capture({ type: 'capture', attempt: controller.snapshot().mission!.capture.attempt, action });
  c({ type: 'detect' });
  c({ type: 'scan' });
  tick(5);
  c({ type: 'identify', speciesId: 'ma-chuong' });
  c({ type: 'stabilize' });
  tick(5);
  const s = () => controller.snapshot().mission!;
  c({ type: 'adjust', frequency: s().capture.target!.frequency, phase: s().capture.target!.phase });
  c({ type: 'start' });
  tick(s().capture.rules.lockSeconds + 0.2);
  tick(s().capture.rules.lockSeconds + 0.2);
  for (const symbol of s().capture.target!.symbols) c({ type: 'symbol', symbol });
  for (let i = 0; i < s().capture.rules.rhythmBeats; i++) {
    tick(s().capture.rules.beatSeconds);
    c({ type: 'beat' });
  }
  c({ type: 'ready' });
  tick(s().capture.rules.lockSeconds + 0.2);
  c({ type: 'seal' });
  expect(s().capture.result?.outcome).toBe('captured');
  const sealed = s().cargo.find((a) => a.kind === 'spirit')!.id;
  expect(Object.values(controller.snapshot().world!.ghosts)[0]!.state).toBe('Captured');
  expect(controller.snapshot().world!.inventories.p0!.cargo).toEqual([sealed]);
  move('platform');
  move('entry');
  act({ type: 'deposit', itemId: sealed });
  tick(3);
  act({ type: 'launch', confirmedRevision: s().revision });
  tick(12);
  expect(s().manifest?.outcome).toBe('Success');
  const rewards = s().rewards;
  expect(command('p0', { type: 'settle' }).ok).toBe(false);
  tick(1);
  expect(s().rewards).toEqual(rewards);
  expect(rewards[0]!.credits).toBeGreaterThan(0);
  controller.dispose();
});

it('keeps travel and door changes consistent, including the destination partition', () => {
  const { controller, command } = match(2);
  expect(command('p0', { type: 'move', nodeId: 'platform' }).ok).toBe(true);
  expect(
    controller.door('p1', {
      roomId: 'test',
      doorId: 'entry',
      sequence: 1,
      expectedVersion: 0,
      open: false,
    }),
  ).toBe(false);
  for (let i = 0; i < 100; i++) controller.step(1 / 30);
  expect(
    controller.door('p1', {
      roomId: 'test',
      doorId: 'entry',
      sequence: 2,
      expectedVersion: 0,
      open: false,
    }),
  ).toBe(true);
  expect(command('p0', { type: 'move', nodeId: 'entry' }).ok).toBe(false);
  controller.dispose();
});

it('predicts the solo carry penalty and normal pair speed with the same authority rules', () => {
  const { controller, command } = match(2);
  for (const id of ['p0', 'p1'])
    expect(command(id, { type: 'move', nodeId: 'platform' }).ok).toBe(true);
  for (let i = 0; i < 65; i++) controller.step(1 / 30);
  expect(command('p0', { type: 'pickup', itemId: 'bell' }).ok).toBe(true);
  let now = 1;
  const client = new NetworkSynchronization(() => now);
  client.playerId = 'p0';
  client.enable(true);
  client.keyframe({ sequence: 1, state: controller.snapshot() });
  const move = (sequence: number) => {
    const w = controller.snapshot().world!,
      p = w.players.p0!;
    client.setControls({ ...neutralInput(), moveX: 1 });
    now += 34;
    client.pump(
      () => {},
      () => {},
    );
    expect(
      controller.input('p0', {
        roomId: 'test',
        epoch: p.epoch,
        serverTick: w.tick,
        inputs: [{ ...neutralInput(sequence), moveX: 1 }],
      }),
    ).toBe(true);
    controller.step(1 / 30);
    const authority = controller.snapshot().world!.players.p0!;
    expect(client.localPose()!.position.x).toBeCloseTo(authority.position.x, 8);
    return authority.position.x - p.position.x;
  };
  expect(move(1)).toBeCloseTo(
    (multiplayerTuning.movementSpeed * multiplayerTuning.cooperation.soloCarryMultiplier) / 30,
  );
  expect(command('p0', { type: 'carryOffer', itemId: 'bell' }).ok).toBe(true);
  expect(command('p1', { type: 'carryJoin', itemId: 'bell' }).ok).toBe(true);
  client.keyframe({ sequence: 2, state: controller.snapshot() });
  expect(move(2)).toBeCloseTo(multiplayerTuning.movementSpeed / 30);
  const world = controller.snapshot().world!;
  expect(world.players.p1!.position.x - world.players.p0!.position.x).toBeCloseTo(0.7);
  controller.dispose();
});
