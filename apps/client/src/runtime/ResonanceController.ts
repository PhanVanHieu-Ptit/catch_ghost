import { createStore } from 'zustand/vanilla';
import { Client, type Room } from '@colyseus/sdk';
import { CaptureBench, CaptureSession, FixedStepRunner } from '@da-hanh/game-core';
import { captureTuning, ghostCatalog } from '@da-hanh/content';
import { CAPTURE_ROOM, type CaptureOptions } from '@da-hanh/protocol';
import type { CaptureAction, CaptureSnapshot } from '@da-hanh/shared';

interface ResonanceView {
  snapshot: CaptureSnapshot | null;
  actorId: string;
  roomId: string | null;
  status: 'connecting' | 'active' | 'disconnected' | 'error';
  rejected: number;
  paused: boolean;
}
/** Lifecycle owner. UI observes 10 Hz snapshots; only solo advances a local authority. */
export class ResonanceController {
  readonly store = createStore<ResonanceView>(() => ({
    snapshot: null,
    actorId: 'solo',
    roomId: null,
    status: 'connecting',
    rejected: 0,
    paused: false,
  }));
  private session: CaptureSession | null = null;
  private room: Room | null = null;
  private runner: FixedStepRunner | null = null;
  private sequence = 0;
  private pendingAdjust: Extract<CaptureAction, { type: 'adjust' }> | null = null;
  private adjustTimer: ReturnType<typeof setTimeout> | null = null;
  private frame = 0;
  private disposed = false;
  private publishSeconds = 0;
  private last = performance.now();
  constructor(readonly network: boolean) {}
  async start(serverUrl: string, options: CaptureOptions, roomId?: string): Promise<void> {
    try {
      if (this.network) {
        const client = new Client(serverUrl);
        const room = roomId
          ? await client.joinById(roomId)
          : await client.create(CAPTURE_ROOM, options);
        if (this.disposed) {
          await room.leave();
          return;
        }
        this.room = room;
        // A dropped primary must start a new attempt; never replay buffered channel input.
        room.reconnection.enabled = false;
        this.store.setState({ actorId: room.sessionId, roomId: room.roomId, status: 'active' });
        room.onMessage('capture-welcome', () => {});
        room.onMessage<CaptureSnapshot>('capture-snapshot', (snapshot) => {
          if (!this.disposed) this.store.setState({ snapshot });
        });
        room.onMessage('capture-rejected', () =>
          this.store.setState((s) => ({ rejected: s.rejected + 1 })),
        );
        room.onLeave(() => {
          if (!this.disposed) this.store.setState({ status: 'disconnected' });
        });
        room.onDrop(() => {
          if (!this.disposed) this.store.setState({ status: 'disconnected' });
        });
        room.onError(() => {
          if (!this.disposed) this.store.setState({ status: 'error' });
        });
      } else {
        const ghost = ghostCatalog.ghosts.find((g) => g.id === options.speciesId)!;
        const bench = new CaptureBench(options);
        bench.actors.set('solo', { battery: 100, connected: true });
        this.session = new CaptureSession(
          crypto.randomUUID(),
          'bench-spirit',
          ghost,
          captureTuning,
          bench,
          options.assistedRhythm,
        );
        this.session.join('solo');
        this.runner = new FixedStepRunner({ fixedStepHz: 30, maxCatchupSteps: 5 }, (dt) => {
          this.session!.step(dt);
          this.publishSeconds += dt;
          if (this.publishSeconds >= 0.1 - 1e-9) {
            this.publishSeconds = 0;
            this.publish();
          }
        });
        this.store.setState({ status: 'active' });
        this.publish();
        this.last = performance.now();
        this.frame = requestAnimationFrame(this.tick);
      }
    } catch {
      if (!this.disposed) this.store.setState({ status: 'error' });
    }
  }
  private readonly tick = (now: number): void => {
    if (this.disposed) return;
    if (!document.hidden && !this.store.getState().paused)
      this.runner?.advance((now - this.last) / 1000);
    else this.runner?.reset();
    this.last = now;
    this.frame = requestAnimationFrame(this.tick);
  };
  private publish(): void {
    if (this.session) this.store.setState({ snapshot: this.session.snapshot() });
  }
  send(action: CaptureAction): void {
    const state = this.store.getState();
    if (this.disposed || state.status !== 'active' || state.paused || !state.snapshot) return;
    if (this.room && action.type === 'adjust') {
      this.pendingAdjust = action;
      this.adjustTimer ??= setTimeout(() => this.flushAdjust(), 80);
      return;
    }
    this.flushAdjust();
    this.transmit(action);
  }
  private flushAdjust(): void {
    if (this.adjustTimer) clearTimeout(this.adjustTimer);
    this.adjustTimer = null;
    const action = this.pendingAdjust;
    this.pendingAdjust = null;
    if (action) this.transmit(action);
  }
  private transmit(action: CaptureAction): void {
    const state = this.store.getState();
    if (this.disposed || !state.snapshot || state.status !== 'active') return;
    const command = {
      sessionId: state.snapshot.sessionId,
      attempt: state.snapshot.attempt,
      sequence: ++this.sequence,
      action,
    };
    if (this.room) this.room.send('capture-command', command);
    else {
      if (!this.session?.command(state.actorId, command))
        this.store.setState((s) => ({ rejected: s.rejected + 1 }));
      this.publish();
    }
  }
  pause(): void {
    if (this.network) return;
    this.store.setState((s) => ({ paused: !s.paused }));
    this.last = performance.now();
    this.runner?.reset();
  }
  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    if (this.adjustTimer) clearTimeout(this.adjustTimer);
    this.pendingAdjust = null;
    this.session?.dispose();
    void this.room?.leave().catch(() => undefined);
    this.room = null;
  }
}
