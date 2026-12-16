import { NetworkSynchronization } from './NetworkSynchronization';
import { Client, type Room } from '@colyseus/sdk';
import { createStore } from 'zustand/vanilla';
import {
  PROTOCOL_VERSION,
  type MatchState,
  type MissionAction,
  type PublicRoom,
  type TeamAction,
  type TeamReceipt,
} from '@da-hanh/shared';
import {
  MULTIPLAYER_ROOM,
  MULTIPLAYER_VERSION,
  sessionResponseSchema,
  roomCodeSchema,
  type LobbyAction,
  type MultiplayerClientMessages,
  type MultiplayerServerMessages,
  type PlayerSession,
  type RoomListResponse,
  type SafetyState,
  type SafetyCommand,
} from '@da-hanh/protocol';

type Status =
  'idle' | 'connecting' | 'connected' | 'reconnecting' | 'disconnected' | 'closed' | 'error';
interface LobbyView {
  safety: SafetyState;
  safetyStatus: 'saved' | 'error' | null;
  teamError: TeamReceipt['error'];
  status: Status;
  snapshot: MatchState | null;
  playerId: string;
  rooms: readonly PublicRoom[];
  pending: boolean;
  error: string | null;
}
/** Owns transport, timers and per-tab capabilities. React only consumes snapshots. */
export class LobbyConnection {
  readonly store = createStore<LobbyView>(() => ({
    safety: {
      settings: { communication: 'off', discoverable: false },
      muted: [],
      blocked: [],
      reports: [],
    },
    safetyStatus: null,
    teamError: null,
    status: 'idle',
    snapshot: null,
    playerId: '',
    rooms: [],
    pending: false,
    error: null,
  }));
  readonly network = new NetworkSynchronization();
  private pumpTimer: ReturnType<typeof setInterval> | null = null;
  private pingSequence = 0;
  private pingAt = 0;
  private pingPending: { sequence: number; at: number } | null = null;
  private room: Room | null = null;
  private readonly client: Client;
  private disposed = false;
  private sequence = Date.now() * 1000;
  private pendingSequence: number | null = null;
  private pendingTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly abort = new AbortController();
  private readonly key: string;
  constructor(
    private readonly url: string,
    private readonly storage: Storage = sessionStorage,
  ) {
    this.client = new Client(url);
    this.key = `da-hanh.multiplayer.${url}`;
  }
  private read(suffix: string): string | null {
    try {
      return this.storage.getItem(`${this.key}.${suffix}`);
    } catch {
      return null;
    }
  }
  private write(suffix: string, value: string | null): void {
    try {
      if (value === null) this.storage.removeItem(`${this.key}.${suffix}`);
      else this.storage.setItem(`${this.key}.${suffix}`, value);
    } catch {
      /* A live connection can work without browser storage. */
    }
  }
  private async json<T>(path: string, body?: unknown): Promise<T> {
    const response = await fetch(`${this.url}${path}`, {
      signal: this.abort.signal,
      ...(body === undefined
        ? {}
        : {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(body),
          }),
    });
    if (!response.ok) throw new Error('connection');
    return response.json() as Promise<T>;
  }
  async refresh(): Promise<void> {
    if (this.disposed) return;
    try {
      const result = await this.json<RoomListResponse>('/multiplayer/rooms');
      if (!this.disposed) this.store.setState({ rooms: result.rooms, error: null });
    } catch {
      if (!this.disposed) this.store.setState({ error: 'connection' });
    }
  }
  private async authenticate(name: string): Promise<PlayerSession> {
    const version = { protocolVersion: PROTOCOL_VERSION, multiplayerVersion: MULTIPLAYER_VERSION };
    const token = this.read('session');
    let session: PlayerSession;
    try {
      session = sessionResponseSchema.parse(
        await this.json('/multiplayer/session', { ...version, name, ...(token ? { token } : {}) }),
      );
    } catch (error) {
      if (!token || this.disposed) throw error;
      this.write('session', null);
      session = sessionResponseSchema.parse(
        await this.json('/multiplayer/session', { ...version, name }),
      );
    }
    this.write('session', session.token);
    return session;
  }
  async connect(
    name: string,
    options:
      | { visibility: 'public' | 'private'; capacity: number }
      | { code: string }
      | { roomId: string },
  ): Promise<void> {
    if (this.disposed || this.room || this.store.getState().status === 'connecting') return;
    this.store.setState({ status: 'connecting', error: null });
    try {
      const auth = await this.authenticate(name);
      const credentials = {
        protocolVersion: PROTOCOL_VERSION,
        multiplayerVersion: MULTIPLAYER_VERSION,
        token: auth.token,
      };
      let room: Room;
      if ('code' in options) {
        const code = roomCodeSchema.parse(options.code.trim().toUpperCase());
        const result = await this.json<{ roomId: string }>('/multiplayer/join', {
          token: auth.token,
          code,
        });
        room = await this.client.joinById(result.roomId, { ...credentials, code });
      } else if ('roomId' in options)
        room = await this.client.joinById(options.roomId, credentials);
      else room = await this.client.create(MULTIPLAYER_ROOM, { ...credentials, ...options });
      this.attach(room);
    } catch {
      if (!this.disposed) this.store.setState({ status: 'error', error: 'connection' });
    }
  }
  async resume(): Promise<void> {
    const token = this.read('reconnect');
    if (!token || this.disposed || this.room) return;
    this.store.setState({ status: 'reconnecting', error: null });
    try {
      this.attach(await this.client.reconnect(token));
    } catch {
      this.write('reconnect', null);
      if (!this.disposed) this.store.setState({ status: 'disconnected', error: 'expired' });
    }
  }
  private attach(room: Room): void {
    if (this.disposed) {
      void room.leave();
      return;
    }
    this.room = room;
    this.write('reconnect', room.reconnectionToken);
    this.network.playerId = room.sessionId;
    this.store.setState({ status: 'connected', playerId: room.sessionId, error: null });
    const on = <K extends keyof MultiplayerServerMessages>(
      type: K,
      callback: (message: MultiplayerServerMessages[K]) => void,
    ) =>
      room.onMessage(type, (payload: MultiplayerServerMessages[K]) => {
        if (this.disposed || this.room !== room) return;
        this.network.measure('rx', type, payload);
        callback(payload);
      });
    const publish = () => {
      const snapshot = this.network.state;
      if (snapshot)
        this.store.setState({
          snapshot,
          ...(snapshot.phase === 'Closed' ? { status: 'closed' as const } : {}),
        });
    };
    on('room-keyframe', (frame) => {
      if (this.network.keyframe(frame)) publish();
    });
    on('room-delta', (delta) => {
      if (this.network.delta(delta, () => this.resync())) publish();
    });
    on('network-pong', ({ sequence }) => {
      if (this.pingPending?.sequence !== sequence) return;
      this.network.pong(performance.now() - this.pingPending.at);
      this.pingPending = null;
    });
    on('team-receipt', (r) => this.store.setState({ teamError: r.error }));
    on('safety-state', (safety) => this.store.setState({ safety }));
    on('safety-receipt', (r) => this.store.setState({ safetyStatus: r.ok ? 'saved' : 'error' }));
    on('door-receipt', (r) => {
      if (!r.ok) this.store.setState({ error: 'actionError' });
    });
    this.pumpTimer = setInterval(() => {
      if (this.store.getState().status !== 'connected') return;
      this.network.pump(
        (batch) => this.transmit('movement-input', batch),
        () => this.resync(),
      );
      const now = performance.now();
      if (now - this.pingAt >= 1000) {
        this.pingAt = now;
        this.pingPending = { sequence: ++this.pingSequence, at: now };
        this.transmit('network-ping', { sequence: this.pingSequence });
      }
    }, 16);
    const receipt = (
      r: MultiplayerServerMessages['lobby-receipt'] | MultiplayerServerMessages['match-receipt'],
    ) => {
      if (r.sequence !== this.pendingSequence) return;
      this.clearPending();
      this.store.setState({ error: r.error });
    };
    on('lobby-receipt', receipt);
    on('match-receipt', receipt);
    on('network-invalid', () => {
      this.clearPending();
      this.store.setState({ error: 'invalid' });
    });
    room.onDrop(() => {
      this.clearPending();
      this.network.suspend();
      this.store.setState({ status: 'reconnecting' });
    });
    room.onReconnect(() => {
      this.write('reconnect', room.reconnectionToken);
      this.store.setState({ status: 'connected', error: null });
      this.resync();
    });
    room.onLeave(() => {
      this.clearPending();
      this.write('reconnect', null);
      this.room = null;
      this.stopNetwork();
      this.store.setState({
        status: this.store.getState().snapshot?.phase === 'Closed' ? 'closed' : 'disconnected',
      });
    });
    room.onError(() => {
      this.clearPending();
      this.store.setState({ error: 'connection' });
    });
  }
  private send<K extends 'lobby-command' | 'match-command'>(
    type: K,
    message: MultiplayerClientMessages[K],
  ): void {
    if (
      !this.room ||
      this.disposed ||
      this.store.getState().status !== 'connected' ||
      this.store.getState().pending
    )
      return;
    this.pendingSequence = message.sequence;
    this.store.setState({ pending: true, error: null });
    this.pendingTimer = setTimeout(() => {
      this.clearPending();
      this.store.setState({ error: 'timeout' });
    }, 5000);
    this.transmit(type, message);
  }
  private transmit<K extends keyof MultiplayerClientMessages>(
    type: K,
    message: MultiplayerClientMessages[K],
  ): void {
    if (!this.room || this.disposed || this.store.getState().status !== 'connected') return;
    this.network.measure('tx', type, message);
    this.room.send(type, message);
  }
  private resync(): void {
    const roomId = this.room?.roomId;
    if (roomId) this.transmit('network-resync', { roomId });
  }
  door(doorId: string, open: boolean): void {
    const s = this.network.state,
      d = s?.world?.doors[doorId];
    if (s && d)
      this.transmit('door-command', {
        roomId: s.id,
        sequence: ++this.sequence,
        doorId,
        expectedVersion: d.version,
        open,
      });
  }
  team(action: TeamAction): void {
    const s = this.store.getState().snapshot;
    if (s) this.transmit('team-command', { roomId: s.id, sequence: ++this.sequence, action });
  }
  safety(action: SafetyCommand['action']): void {
    const s = this.store.getState().snapshot;
    if (s) {
      this.store.setState({ safetyStatus: null });
      this.transmit('safety-command', { roomId: s.id, sequence: ++this.sequence, action });
    }
  }
  private stopNetwork(): void {
    if (this.pumpTimer) clearInterval(this.pumpTimer);
    this.pumpTimer = null;
    this.pingPending = null;
    this.network.reset();
  }
  lobby(action: LobbyAction): void {
    const s = this.store.getState().snapshot;
    if (s)
      this.send('lobby-command', {
        roomId: s.id,
        sequence: ++this.sequence,
        expectedRevision: s.revision,
        action,
      });
  }
  match(action: MissionAction): void {
    const s = this.store.getState().snapshot?.mission;
    if (s)
      this.send('match-command', {
        missionId: s.id,
        sequence: ++this.sequence,
        expectedRevision: s.revision,
        action,
      });
  }
  private clearPending(): void {
    if (this.pendingTimer) clearTimeout(this.pendingTimer);
    this.pendingTimer = null;
    this.pendingSequence = null;
    this.store.setState({ pending: false });
  }
  leave(): void {
    this.stopNetwork();
    this.write('reconnect', null);
    this.clearPending();
    const room = this.room;
    this.room = null;
    if (room) {
      room.removeAllListeners();
      void room.leave();
    }
    this.store.setState({ status: 'idle', snapshot: null, playerId: '', error: null });
  }
  dispose(): void {
    this.disposed = true;
    this.abort.abort();
    if (this.room) this.leave();
    else {
      this.clearPending();
      this.stopNetwork();
    }
  }
}
