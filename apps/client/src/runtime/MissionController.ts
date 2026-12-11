import { localEconomy, ACCOUNT_TOKEN_KEY } from './EconomyController';
import { localBase, baseGrantFromMission } from './BaseController';
import { localCharacters } from './CharacterProgression';
import { createStore } from 'zustand/vanilla';
import { Client, type Room } from '@colyseus/sdk';
import { FixedStepRunner, MissionSystem } from '@da-hanh/game-core';
import { captureTuning, ghostCatalog, missionCatalog } from '@da-hanh/content';
import { MISSION_ROOM, missionCommandSchema } from '@da-hanh/protocol';
import type { MissionAction, MissionError, MissionReceipt, MissionSnapshot } from '@da-hanh/shared';

export interface MissionView {
  snapshot: MissionSnapshot | null;
  actorId: string;
  roomId: string | null;
  status: 'idle' | 'connecting' | 'active' | 'disconnected' | 'error';
  error: MissionError | null;
  pending: boolean;
}
export class MissionController {
  readonly store = createStore<MissionView>(() => ({
    snapshot: null,
    actorId: 'solo-investigator',
    roomId: null,
    status: 'idle',
    error: null,
    pending: false,
  }));
  private system: MissionSystem | null = null;
  private room: Room | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private disposed = false;
  private sequence = 0;
  private queuedAdjustment: Extract<MissionAction, { type: 'capture' }> | null = null;
  private adjustmentTimer: ReturnType<typeof setTimeout> | null = null;
  startSolo(definitionId = 'collection'): void {
    if (this.disposed || this.store.getState().status !== 'idle') return;
    if (localCharacters.store.getState().corrupt) {
      this.store.setState({ status: 'error' });
      return;
    }
    const system = new MissionSystem(
      crypto.randomUUID(),
      missionCatalog,
      { ghost: ghostCatalog.ghosts[0]!, capture: captureTuning, definitionId },
      {
        settle: (m) =>
          localEconomy.settle(m, this.store.getState().actorId, () => {
            if (this.disposed || this.system?.id !== m.missionId) return;
            const error = this.system.settle();
            this.store.setState({ error });
            this.publishSolo();
          }),
      },
      localCharacters.authority,
    );
    system.addActor(this.store.getState().actorId);
    this.system = system;
    this.store.setState({ snapshot: system.snapshot(), status: 'active' });
    const runner = new FixedStepRunner({ fixedStepHz: 30, maxCatchupSteps: 10 }, (dt) =>
      system.step(dt),
    );
    let last = performance.now();
    this.timer = setInterval(() => {
      const now = performance.now();
      runner.advance((now - last) / 1000);
      last = now;
      if (system.snapshot().manifest && system.snapshot().phase !== 'Settlement') system.settle();
      this.publishSolo();
    }, 100);
  }
  async startOnline(url: string, roomId?: string, definitionId = 'collection'): Promise<void> {
    if (this.disposed || this.store.getState().status !== 'idle') return;
    this.store.setState({ status: 'connecting' });
    try {
      const client = new Client(url);
      let accountToken: string | null = null;
      try {
        accountToken = localStorage.getItem(ACCOUNT_TOKEN_KEY);
      } catch {
        /* server can issue a new guest capability */
      }
      const options = { definitionId, ...(accountToken ? { accountToken } : {}) };
      const room = roomId
        ? await client.joinById(roomId, options)
        : await client.create(MISSION_ROOM, options);
      if (this.disposed) {
        await room.leave();
        return;
      }
      this.room = room;
      room.onMessage<string>('account-token', (token) => {
        try {
          localStorage.setItem(ACCOUNT_TOKEN_KEY, token);
        } catch {
          this.store.setState({ error: 'settlement' });
        }
      });
      this.store.setState({ actorId: room.sessionId, roomId: room.roomId, status: 'active' });
      room.onMessage<MissionSnapshot>('mission-snapshot', (snapshot) => {
        if (!this.disposed) this.store.setState({ snapshot });
      });
      room.onMessage<MissionReceipt>('mission-receipt', (r) => {
        if (!this.disposed) {
          this.store.setState({ pending: false, error: r.error });
          if (this.queuedAdjustment) this.scheduleAdjustment();
        }
      });
      room.onMessage('mission-invalid', () =>
        this.store.setState({ pending: false, error: 'invalid' }),
      );
      room.onDrop(() => {
        this.queuedAdjustment = null;
        if (!this.disposed) this.store.setState({ status: 'disconnected', pending: false });
      });
      room.onReconnect(() => {
        if (!this.disposed) this.store.setState({ status: 'active', pending: false });
      });
      room.onLeave(() => {
        if (!this.disposed) this.store.setState({ status: 'disconnected', pending: false });
      });
      room.onError(() => {
        if (!this.disposed) this.store.setState({ status: 'error', pending: false });
      });
    } catch {
      if (!this.disposed) this.store.setState({ status: 'error', pending: false });
    }
  }
  send(action: MissionAction): void {
    if (action.type === 'capture' && action.action.type === 'adjust') {
      this.queuedAdjustment = action;
      this.scheduleAdjustment();
      return;
    }
    this.dispatch(action);
  }
  private scheduleAdjustment(): void {
    if (this.disposed || this.adjustmentTimer) return;
    this.adjustmentTimer = setTimeout(() => {
      this.adjustmentTimer = null;
      if (this.store.getState().pending) return;
      const action = this.queuedAdjustment;
      this.queuedAdjustment = null;
      if (action) this.dispatch(action);
    }, 75);
  }
  private dispatch(action: MissionAction): void {
    const v = this.store.getState();
    if (this.disposed || v.status !== 'active' || !v.snapshot) return;
    if (v.pending) {
      if (action.type === 'capture' && action.action.type === 'adjust')
        this.queuedAdjustment = action;
      return;
    }
    const parsed = missionCommandSchema.safeParse({
      missionId: v.snapshot.id,
      sequence: ++this.sequence,
      expectedRevision: v.snapshot.revision,
      action,
    });
    if (!parsed.success) {
      this.store.setState({ error: 'invalid' });
      return;
    }
    if (this.system) {
      const r = this.system.command(v.actorId, parsed.data);
      this.store.setState({ error: r.error });
      this.publishSolo();
    } else if (this.room) {
      this.store.setState({ pending: true, error: null });
      this.room.send('mission-command', parsed.data);
    }
  }
  private publishSolo(): void {
    if (!this.system) return;
    const snapshot = this.system.snapshot();
    this.store.setState({ snapshot });
    localCharacters.lock(['Loading', 'Exploring', 'Extraction'].includes(snapshot.phase));
    localCharacters.publish();
    localEconomy.lock(
      ['Loading', 'Exploring', 'Extraction'].includes(snapshot.phase) ||
        (!!snapshot.manifest && snapshot.phase !== 'Settlement'),
    );
    const grant = baseGrantFromMission(snapshot, this.store.getState().actorId);
    if (grant) void localBase.grant(grant);
  }
  dispose(): void {
    this.disposed = true;
    this.queuedAdjustment = null;
    if (this.adjustmentTimer) clearTimeout(this.adjustmentTimer);
    if (this.timer) clearInterval(this.timer);
    if (this.system) {
      localCharacters.publish();
      localCharacters.lock(false);
      localEconomy.lock(false);
    }
    this.system?.dispose();
    this.system = null;
    if (this.room) {
      this.room.removeAllListeners();
      void this.room.leave();
      this.room = null;
    }
  }
}
