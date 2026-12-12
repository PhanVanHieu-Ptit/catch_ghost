import { Room, type Client } from '@colyseus/core';
import { FixedStepRunner } from '@da-hanh/game-core';
import { multiplayerTuning, type MultiplayerTuning } from '@da-hanh/content';
import {
  roomOptionsSchema,
  inputBatchSchema,
  doorCommandSchema,
  networkPingSchema,
  networkResyncSchema,
  type PlayerSession,
  type MultiplayerServerMessages,
} from '@da-hanh/protocol';
import { ReplicationStream } from '../multiplayer/Replication.js';
import { RoomController } from '../multiplayer/RoomController.js';
import { MessageValidator } from '../multiplayer/MessageValidator.js';
import type { SessionManager } from '../multiplayer/SessionManager.js';
import type { RoomDirectory } from '../multiplayer/RoomDirectory.js';

export function multiplayerRoom(
  sessions: SessionManager,
  directory: RoomDirectory,
  tuning: MultiplayerTuning = multiplayerTuning,
): new () => Room {
  return class MultiplayerRoom extends Room {
    override maxMessagesPerSecond = tuning.maxMessagesPerSecond;
    private readonly streams = new Map<string, ReplicationStream>();
    private readonly resyncAt = new Map<string, number>();
    private controller!: RoomController;
    private readonly validator = new MessageValidator();
    private readonly identities = new Map<string, string>();
    private owner!: string;
    private stopping = false;
    override async onCreate(input: unknown): Promise<void> {
      const options = roomOptionsSchema.parse(input);
      this.owner = sessions.authenticate(options.token).id;
      this.maxClients = options.capacity;
      this.autoDispose = false;
      this.controller = new RoomController(
        this.roomId,
        directory.newCode(),
        options.visibility,
        options.capacity,
        tuning,
      );
      directory.add(this.controller);
      await this.setPrivate(options.visibility === 'private');
      const runner = new FixedStepRunner(
        { fixedStepHz: tuning.fixedStepHz, maxCatchupSteps: 10 },
        (dt) => this.controller.step(dt),
      );
      let elapsed = 0;
      this.setSimulationInterval((milliseconds) => {
        runner.advance(milliseconds / 1000);
        elapsed += milliseconds / 1000;
        if (elapsed >= 1 / tuning.snapshotHz) {
          elapsed = 0;
          this.publish();
        }
      }, 1000 / tuning.fixedStepHz);
      this.onMessage<unknown>('lobby-command', (client, payload) => {
        const c = this.validator.lobby(client.sessionId, payload);
        if (!c) {
          this.sendTyped(client, 'network-invalid', { code: 'invalid' });
          return;
        }
        const receipt = this.controller.command(client.sessionId, c);
        this.sendTyped(client, 'lobby-receipt', receipt);
        if (receipt.ok && c.action.type === 'visibility')
          void this.setPrivate(c.action.visibility === 'private');
        this.publish();
      });
      this.onMessage<unknown>('match-command', (client, payload) => {
        const c = this.validator.match(client.sessionId, payload);
        if (!c) {
          this.sendTyped(client, 'network-invalid', { code: 'invalid' });
          return;
        }
        this.sendTyped(client, 'match-receipt', this.controller.match(client.sessionId, c));
        this.publish();
      });
      this.onMessage<unknown>('team-command', (client, payload) => {
        const c = this.validator.team(client.sessionId, payload);
        if (!c) {
          this.sendTyped(client, 'network-invalid', { code: 'invalid' });
          return;
        }
        this.sendTyped(client, 'team-receipt', this.controller.team(client.sessionId, c));
        this.publish();
      });
      this.onMessage<unknown>('movement-input', (client, payload) => {
        const parsed = inputBatchSchema.safeParse(payload);
        if (!parsed.success) this.sendTyped(client, 'network-invalid', { code: 'invalid' });
        else this.controller.input(client.sessionId, parsed.data); // Stale epochs are normal during travel/reconnect.
      });
      this.onMessage<unknown>('door-command', (client, payload) => {
        const parsed = doorCommandSchema.safeParse(payload);
        if (!parsed.success) {
          this.sendTyped(client, 'network-invalid', { code: 'invalid' });
          return;
        }
        this.sendTyped(client, 'door-receipt', {
          sequence: parsed.data.sequence,
          ok: this.controller.door(client.sessionId, parsed.data),
        });
      });
      this.onMessage<unknown>('network-ping', (client, payload) => {
        const parsed = networkPingSchema.safeParse(payload);
        if (parsed.success) this.sendTyped(client, 'network-pong', parsed.data);
      });
      this.onMessage<unknown>('network-resync', (client, payload) => {
        const parsed = networkResyncSchema.safeParse(payload);
        const now = this.clock.elapsedTime;
        if (
          !parsed.success ||
          parsed.data.roomId !== this.roomId ||
          now - (this.resyncAt.get(client.sessionId) ?? -Infinity) < 500
        )
          return;
        this.resyncAt.set(client.sessionId, now);
        this.streams.get(client.sessionId)?.reset();
        this.publish();
      });
      this.onMessage('*', (client) =>
        this.sendTyped(client, 'network-invalid', { code: 'invalid' }),
      );
    }
    private sendTyped<K extends keyof MultiplayerServerMessages>(
      client: Client,
      type: K,
      payload: MultiplayerServerMessages[K],
    ): void {
      client.send(type, payload);
    }
    override onAuth(_client: Client, input: unknown): PlayerSession {
      const options = roomOptionsSchema.parse(input);
      const session = sessions.authenticate(options.token);
      const state = this.controller.snapshot();
      if (
        !this.controller.joinable() ||
        (state.visibility === 'private' && session.id !== this.owner && options.code !== state.code)
      )
        throw new Error('Room unavailable');
      return session;
    }
    override onJoin(client: Client): void {
      const auth = client.auth as PlayerSession;
      sessions.bind(auth.id, this.roomId, client.sessionId);
      try {
        this.controller.join(client.sessionId, auth.name);
      } catch (error) {
        sessions.release(auth.id, this.roomId, client.sessionId);
        throw error;
      }
      this.identities.set(client.sessionId, auth.id);
      this.streams.set(client.sessionId, new ReplicationStream());
      this.publish();
    }
    override async onDrop(client: Client): Promise<void> {
      this.controller.disconnect(client.sessionId);
      this.publish();
      try {
        await this.allowReconnection(client, tuning.reconnectSeconds);
      } catch {
        /* onLeave releases the expired seat and session. */
      }
    }
    override onReconnect(client: Client): void {
      this.streams.get(client.sessionId)?.reset();
      if (!this.controller.reconnect(client.sessionId)) {
        client.leave();
        return;
      }
      this.publish();
    }
    override onLeave(client: Client): void {
      const identity = this.identities.get(client.sessionId);
      if (!identity) return;
      sessions.release(identity, this.roomId, client.sessionId);
      this.identities.delete(client.sessionId);
      this.streams.delete(client.sessionId);
      this.resyncAt.delete(client.sessionId);
      this.validator.forget(client.sessionId);
      this.controller.leave(client.sessionId);
      if (this.identities.size === 0) this.controller.close();
      this.publish();
    }
    private publish(): void {
      if (this.stopping || !this.controller) return;
      const state = this.controller.snapshot();
      for (const client of this.clients) {
        const stream = this.streams.get(client.sessionId);
        if (!stream) continue;
        const message = stream.next(state, client.sessionId, this.clock.elapsedTime / 1000);
        client.send(message.type, message.payload);
      }
      if (!['Waiting', 'Preparing'].includes(state.phase) && !this.locked) void this.lock();
      if (state.phase === 'Closed') {
        this.stopping = true;
        directory.remove(state.code);
        void this.disconnect();
      }
    }
    override onDispose(): void {
      if (!this.controller) return;
      directory.remove(this.controller.code);
      for (const [player, identity] of this.identities)
        sessions.release(identity, this.roomId, player);
      this.identities.clear();
      this.streams.clear();
      this.resyncAt.clear();
      this.validator.clear();
      this.controller.dispose();
    }
  };
}
