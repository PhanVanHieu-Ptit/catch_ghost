import { Room, type Client } from '@colyseus/core';
import { FixedStepRunner } from '@da-hanh/game-core';
import { multiplayerTuning, type MultiplayerTuning } from '@da-hanh/content';
import {
  roomOptionsSchema,
  type PlayerSession,
  type MultiplayerServerMessages,
} from '@da-hanh/protocol';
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
    override maxMessagesPerSecond = 30;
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
      this.validator.forget(client.sessionId);
      this.controller.leave(client.sessionId);
      if (this.identities.size === 0) this.controller.close();
      this.publish();
    }
    private publish(): void {
      if (this.stopping || !this.controller) return;
      const state = this.controller.snapshot();
      this.broadcast('room-snapshot', state satisfies MultiplayerServerMessages['room-snapshot']);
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
      this.validator.clear();
      this.controller.dispose();
    }
  };
}
