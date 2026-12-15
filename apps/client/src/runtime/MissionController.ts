import { gameModes, localStory } from './StoryController.js';
import type { CustomRoomRules, GameModeId } from '@da-hanh/shared';
import { localEconomy, ACCOUNT_TOKEN_KEY } from './EconomyController.js';
import { localBase, baseGrantFromMission } from './BaseController.js';
import { localCharacters } from './CharacterProgression.js';
import { createStore } from 'zustand/vanilla';
import { Client, type Room } from '@colyseus/sdk';
import { FixedStepRunner, MissionSystem } from '@da-hanh/game-core';
import { captureTuning, ghostCatalog, missionCatalog } from '@da-hanh/content';
import { MISSION_ROOM, missionCommandSchema } from '@da-hanh/protocol';
import type { MissionAction, MissionError, MissionReceipt, MissionSnapshot } from '@da-hanh/shared';

export interface MissionView {
  catalog?: typeof missionCatalog;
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
  readonly catalog: typeof missionCatalog;
  private readonly mode: ReturnType<typeof gameModes.get> | undefined;
  constructor(options?: { modeId: GameModeId; storyMissionId?: string; custom?: CustomRoomRules }) {
    const run = options
      ? gameModes.createMission(missionCatalog, options.modeId, options)
      : undefined;
    this.catalog = run?.catalog ?? missionCatalog;
    this.mode = run?.mode;
    this.store.setState({ catalog: this.catalog });
  }
  private system: MissionSystem | null = null;
  private room: Room | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private disposed = false;
  private sequence = 0;
  private queuedAdjustment: Extract<MissionAction, { type: 'capture' }> | null = null;
  private adjustmentTimer: ReturnType<typeof setTimeout> | null = null;
  startSolo(definitionId = 'collection'): void {
    if (this.disposed || this.store.getState().status !== 'idle') return;
    if (this.mode) definitionId = this.catalog.missions[0]!.id;
    if (this.mode?.id === 'story' && !localStory.begin(definitionId)) {
      this.store.setState({ status: 'error', error: 'locked' });
      return;
    }
    if (localCharacters.store.getState().corrupt) {
      this.store.setState({ status: 'error' });
      return;
    }
    const system = new MissionSystem(
      crypto.randomUUID(),
      this.catalog,
      {
        ghost: ghostCatalog.ghosts[0]!,
        capture: captureTuning,
        definitionId,
        ...(this.mode ? { gameMode: this.mode } : {}),
      },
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
    if (this.mode?.id === 'story') {
      this.store.setState({ status: 'error', error: 'invalid' });
      return;
    }
    this.store.setState({ status: 'connecting' });
    try {
      const client = new Client(url);
      let accountToken: string | null = null;
      try {
        accountToken = localStorage.getItem(ACCOUNT_TOKEN_KEY);
      } catch {
        /* server can issue a new guest capability */
      }
      const options = {
        definitionId,
        ...(accountToken ? { accountToken } : {}),
        ...(this.mode ? { modeId: this.mode.id } : {}),
        ...(this.mode?.id === 'custom'
          ? {
              custom: {
                missionId: this.mode.missionId,
                deadlineSeconds: this.mode.gameplay.deadlineSeconds,
                hazards: this.mode.gameplay.hazards,
              },
            }
          : {}),
      };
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
        if (!this.disposed) {
          const mode = snapshot.gameMode?.definition;
          const catalog = mode
            ? {
                ...missionCatalog,
                missions: [snapshot.definition],
                rules: {
                  ...missionCatalog.rules,
                  ...mode.rewards,
                  deadlineSeconds: mode.gameplay.deadlineSeconds ?? 1800,
                  hazardSeconds: mode.gameplay.hazardSeconds,
                },
                nodes: missionCatalog.nodes.map((n) => ({
                  ...n,
                  hazard: mode.gameplay.hazards && n.hazard,
                })),
              }
            : missionCatalog;
          this.store.setState({ snapshot, catalog });
        }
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
    if (snapshot.phase === 'Settlement' && snapshot.manifest && this.mode?.id === 'story')
      localStory.settle(snapshot.manifest, this.store.getState().actorId);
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
