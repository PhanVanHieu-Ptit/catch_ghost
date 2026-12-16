import { Room, type Client } from '@colyseus/core';
import { FixedStepRunner } from '@da-hanh/game-core';
import { multiplayerTuning, type MultiplayerTuning } from '@da-hanh/content';
import {
  roomOptionsSchema,
  inputBatchSchema,
  doorCommandSchema,
  networkPingSchema,
  networkResyncSchema,
  safetyCommandSchema,
  type SafetyCommand,
  type PlayerSession,
  type MultiplayerServerMessages,
} from '@da-hanh/protocol';
import { ReplicationStream } from '../multiplayer/Replication.js';
import { RoomController } from '../multiplayer/RoomController.js';
import { MessageValidator } from '../multiplayer/MessageValidator.js';
import type { SessionManager } from '../multiplayer/SessionManager.js';
import type { RoomDirectory } from '../multiplayer/RoomDirectory.js';
import { RateLimiter } from '../security/RateLimiter.js';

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
    private readonly credentials = new Map<string, PlayerSession>();
    private readonly banned = new Set<string>();
    private readonly safetyRates = new RateLimiter(
      tuning.safety.commandBurst,
      tuning.safety.commandsPerSecond,
    );
    private readonly safetySequences = new Map<string, number>();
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
      directory.add(this.controller, () => {
        const host = this.controller.snapshot().hostId;
        return !!host && sessions.safety.settings(this.identities.get(host) ?? '').discoverable;
      });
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
        if (!this.active(client)) return;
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
        if (!this.active(client)) return;
        const c = this.validator.match(client.sessionId, payload);
        if (!c) {
          this.sendTyped(client, 'network-invalid', { code: 'invalid' });
          return;
        }
        this.sendTyped(client, 'match-receipt', this.controller.match(client.sessionId, c));
        this.publish();
      });
      this.onMessage<unknown>('team-command', (client, payload) => {
        if (!this.active(client)) return;
        const c = this.validator.team(client.sessionId, payload);
        if (!c) {
          this.sendTyped(client, 'network-invalid', { code: 'invalid' });
          return;
        }
        const identity = this.identities.get(client.sessionId);
        if (
          ['ping', 'chat', 'emote'].includes(c.action.type) &&
          (!identity || sessions.safety.settings(identity).communication === 'off')
        ) {
          this.sendTyped(client, 'team-receipt', {
            sequence: c.sequence,
            ok: false,
            error: 'invalid',
          });
          return;
        }
        this.sendTyped(client, 'team-receipt', this.controller.team(client.sessionId, c));
        this.publish();
      });
      this.onMessage<unknown>('movement-input', (client, payload) => {
        if (!this.active(client)) return;
        const parsed = inputBatchSchema.safeParse(payload);
        if (!parsed.success) this.sendTyped(client, 'network-invalid', { code: 'invalid' });
        else this.controller.input(client.sessionId, parsed.data); // Stale epochs are normal during travel/reconnect.
      });
      this.onMessage<unknown>('door-command', (client, payload) => {
        if (!this.active(client)) return;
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
        if (!this.active(client)) return;
        const parsed = networkPingSchema.safeParse(payload);
        if (parsed.success) this.sendTyped(client, 'network-pong', parsed.data);
      });
      this.onMessage<unknown>('network-resync', (client, payload) => {
        if (!this.active(client)) return;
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
      this.onMessage<unknown>('safety-command', (client, payload) => {
        if (!this.active(client)) return;
        const parsed = safetyCommandSchema.safeParse(payload);
        if (
          !parsed.success ||
          parsed.data.roomId !== this.roomId ||
          parsed.data.sequence <= (this.safetySequences.get(client.sessionId) ?? 0)
        ) {
          this.sendTyped(client, 'network-invalid', { code: 'invalid' });
          return;
        }
        const command = parsed.data;
        this.safetySequences.set(client.sessionId, command.sequence);
        const error = this.safetyRates.accept(client.sessionId)
          ? this.safety(client, command)
          : 'limited';
        this.sendTyped(client, 'safety-receipt', { sequence: command.sequence, ok: !error, error });
        // Redaction changes must replace previous communication immediately.
        for (const stream of this.streams.values()) stream.reset();
        this.publish();
      });
      this.onMessage('*', (client) =>
        this.sendTyped(client, 'network-invalid', { code: 'invalid' }),
      );
    }
    private active(client: Client): boolean {
      const credential = this.credentials.get(client.sessionId);
      if (credential && credential.expiresAt > Date.now() && !this.banned.has(credential.id))
        return true;
      this.onLeave(client);
      void client.leave(4003);
      return false;
    }
    private safety(
      client: Client,
      command: SafetyCommand,
    ): 'invalid' | 'host' | 'phase' | 'limited' | null {
      const id = this.identities.get(client.sessionId),
        state = this.controller.snapshot();
      if (!id) return 'invalid';
      const a = command.action;
      const target = 'targetId' in a ? this.identities.get(a.targetId) : undefined;
      if ('targetId' in a && (!target || target === id)) return 'invalid';
      if (a.type === 'kick') {
        if (state.hostId !== client.sessionId) return 'host';
        // Lobby-only: a host cannot steal settled cargo or deny an active participant rewards.
        if (!['Waiting', 'Preparing'].includes(state.phase)) return 'phase';
        this.banned.add(target!);
        this.controller.leave(a.targetId);
        const peer = this.clients.find((c) => c.sessionId === a.targetId);
        if (peer) void peer.leave(4003);
        return null;
      }
      return sessions.safety.update(id, a, target, this.roomId) ? null : 'limited';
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
        this.banned.has(session.id) ||
        [...this.identities.values()].some((id) => sessions.safety.conflicts(id, session.id)) ||
        (this.identities.size === 0 && session.id !== this.owner) ||
        (state.visibility === 'private' && session.id !== this.owner && options.code !== state.code)
      )
        throw new Error('Room unavailable');
      return session;
    }
    override onJoin(client: Client): void {
      const auth = client.auth as PlayerSession;
      sessions.authenticate(auth.token);
      if (
        this.banned.has(auth.id) ||
        [...this.identities.values()].some((id) => sessions.safety.conflicts(id, auth.id))
      )
        throw new Error('Room unavailable');
      sessions.bind(auth.id, this.roomId, client.sessionId);
      try {
        this.controller.join(client.sessionId, auth.name);
      } catch (error) {
        sessions.release(auth.id, this.roomId, client.sessionId);
        throw error;
      }
      this.identities.set(client.sessionId, auth.id);
      this.credentials.set(client.sessionId, auth);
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
      const credential = this.credentials.get(client.sessionId);
      if (!credential || credential.expiresAt <= Date.now() || this.banned.has(credential.id)) {
        this.onLeave(client);
        void client.leave(4003);
        return;
      }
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
      this.credentials.delete(client.sessionId);
      this.safetySequences.delete(client.sessionId);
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
        const identity = this.identities.get(client.sessionId);
        const credential = this.credentials.get(client.sessionId);
        if (!identity || !credential) continue;
        if (credential.expiresAt <= Date.now()) {
          this.onLeave(client);
          void client.leave(4003);
          return;
        }
        const stream = this.streams.get(client.sessionId);
        if (!stream) continue;
        const visible = state.cooperation
          ? {
              ...state,
              cooperation: {
                ...state.cooperation,
                signals: state.cooperation.signals.filter((signal) =>
                  sessions.safety.receives(identity, this.identities.get(signal.actorId) ?? ''),
                ),
              },
            }
          : state;
        const message = stream.next(visible, client.sessionId, this.clock.elapsedTime / 1000);
        client.send(message.type, message.payload);
        this.sendTyped(
          client,
          'safety-state',
          sessions.safety.view(
            identity,
            this.identities,
            this.roomId,
            state.hostId === client.sessionId,
          ),
        );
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
      this.credentials.clear();
      this.banned.clear();
      this.safetySequences.clear();
      this.streams.clear();
      this.resyncAt.clear();
      this.validator.clear();
      this.controller.dispose();
    }
  };
}
