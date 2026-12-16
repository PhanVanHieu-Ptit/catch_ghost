import { createStore } from 'zustand/vanilla';
import { Client, type Room } from '@colyseus/sdk';
import { economyCatalog, parseSaveGame } from '@da-hanh/content';
import { createSaveGame, EconomyFailure, ResourceTransactions } from '@da-hanh/game-core';
import { ECONOMY_ROOM, economyCommandSchema } from '@da-hanh/protocol';
import type {
  EconomyAction,
  EconomyError,
  MissionManifest,
  MissionReward,
  SaveGame,
} from '@da-hanh/shared';
import { SaveGameService } from '../persistence/SaveGameService.js';
import { IndexedDbSaveStore } from '../persistence/IndexedDbSaveStore.js';

export class LocalEconomyController {
  readonly store = createStore<{
    save: SaveGame;
    status: 'loading' | 'saved' | 'recovered' | 'error';
    error: EconomyError | null;
    locked: boolean;
  }>(() => ({
    save: createSaveGame(economyCatalog),
    status: 'loading',
    error: null,
    locked: false,
  }));
  private readonly settled = new Map<string, MissionReward>();
  private readonly settling = new Set<string>();
  private readonly transactions = new ResourceTransactions(economyCatalog);
  private queue: Promise<unknown> = Promise.resolve();
  constructor(readonly service: SaveGameService) {}
  private run(change?: (s: SaveGame) => SaveGame): Promise<void> {
    const next = this.queue.then(async () => {
      try {
        const result = await this.service.update(change);
        this.store.setState({
          save: result.save,
          status: result.recovered ? 'recovered' : 'saved',
          error: null,
        });
      } catch (e) {
        this.store.setState({
          status: 'error',
          error: e instanceof EconomyFailure ? e.code : 'storage',
        });
      }
    });
    this.queue = next;
    return next;
  }
  load(): Promise<void> {
    return this.run();
  }
  command(action: EconomyAction): Promise<void> {
    const v = this.store.getState();
    if (v.locked) {
      this.store.setState({ error: 'locked' });
      return Promise.resolve();
    }
    const cmd = economyCommandSchema.parse({
      id: crypto.randomUUID(),
      expectedRevision: v.save.revision,
      action,
    });
    return this.run((s) => this.transactions.command(s, cmd));
  }
  reward(m: MissionManifest, playerId: string): Promise<void> {
    return this.run((s) => this.transactions.reward(s, m, playerId));
  }
  settle(
    manifest: MissionManifest,
    playerId: string,
    onReady?: () => void,
  ): readonly MissionReward[] {
    const cached = this.settled.get(manifest.missionId);
    if (cached) return [cached];
    if (!this.settling.has(manifest.missionId)) {
      this.settling.add(manifest.missionId);
      void this.reward(manifest, playerId).then(() => {
        const reward = this.store
          .getState()
          .save.economy.ledger.find((e) => e.id === `reward:${manifest.missionId}`)?.reward;
        this.settling.delete(manifest.missionId);
        if (this.store.getState().status !== 'error' && reward) {
          this.settled.set(manifest.missionId, reward);
          onReady?.();
        }
      });
    }
    throw new Error('Local settlement pending');
  }
  lock(locked: boolean): void {
    this.store.setState({ locked });
  }
  async exportSaves(): Promise<string> {
    try {
      return JSON.stringify(await this.service.exportBackup(), null, 2);
    } catch {
      this.store.setState({ error: 'storage' });
      return '';
    }
  }
  async restore(raw: string): Promise<void> {
    if (this.store.getState().locked) return;
    const next = this.queue.then(async () => {
      try {
        const r = await this.service.restore(raw);
        this.settled.clear();
        this.store.setState({ save: r.save, status: 'saved', error: null });
      } catch {
        this.store.setState({ error: 'invalid' });
      }
    });
    this.queue = next;
    await next;
  }
}
export const localEconomy = new LocalEconomyController(
  new SaveGameService(new IndexedDbSaveStore()),
);
export const ACCOUNT_TOKEN_KEY = 'da-hanh.account-token';
/** Only an opaque server-issued capability is cached locally, never the authoritative online wallet. */
export class OnlineEconomyController {
  readonly store = createStore<{
    save: SaveGame | null;
    deleted: boolean;
    pending: boolean;
    error: EconomyError | null;
    connected: boolean;
  }>(() => ({ save: null, deleted: false, pending: false, error: null, connected: false }));
  private room: Room | null = null;
  private pendingCommand: { id: string; expectedRevision: number; action: EconomyAction } | null =
    null;
  private disposed = false;
  activate(): void {
    this.disposed = false;
  }
  async connect(url: string): Promise<void> {
    this.store.setState({ pending: true, deleted: false });
    try {
      const token = localStorage.getItem(ACCOUNT_TOKEN_KEY);
      const room = await new Client(url).joinOrCreate(ECONOMY_ROOM, token ? { token } : {});
      if (this.disposed) {
        await room.leave();
        return;
      }
      this.room = room;
      room.onMessage('account-deleted', () => {
        try {
          localStorage.removeItem(ACCOUNT_TOKEN_KEY);
        } catch {
          /* Revoked on the server already. */
        }
        this.pendingCommand = null;
        this.store.setState({
          save: null,
          deleted: true,
          connected: false,
          pending: false,
          error: null,
        });
      });
      room.onMessage<string>('account-token', (t) => {
        try {
          localStorage.setItem(ACCOUNT_TOKEN_KEY, t);
        } catch {
          this.store.setState({ error: 'storage' });
        }
      });
      room.onMessage<unknown>('economy-save', (s) => {
        try {
          parseSaveGame(s);
        } catch {
          this.store.setState({ pending: false, error: 'corrupt' });
          return;
        }
        this.pendingCommand = null;
        this.store.setState({
          save: parseSaveGame(s),
          pending: false,
          connected: true,
          error: null,
        });
      });
      room.onMessage<EconomyError>('economy-error', (error) =>
        this.store.setState({ error, pending: false }),
      );
      room.onDrop(() =>
        this.store.setState({ connected: false, pending: false, error: 'storage' }),
      );
      room.onReconnect(() => {
        this.store.setState({ connected: true });
        this.retry();
      });
      room.onLeave(() => this.store.setState({ connected: false, pending: false }));
      room.onError(() =>
        this.store.setState({ connected: false, pending: false, error: 'storage' }),
      );
    } catch {
      this.store.setState({ error: 'storage', pending: false, connected: false });
    }
  }
  command(action: EconomyAction): void {
    const v = this.store.getState();
    if (!v.save || !this.room || v.pending) return;
    this.store.setState({ pending: true });
    this.pendingCommand = { id: crypto.randomUUID(), expectedRevision: v.save.revision, action };
    this.room.send('economy-command', this.pendingCommand);
  }
  retry(): void {
    if (this.pendingCommand && this.room) {
      this.store.setState({ pending: true });
      this.room.send('economy-command', this.pendingCommand);
    } else this.refresh();
  }
  refresh(): void {
    this.room?.send('economy-refresh');
  }
  deleteAccount(confirm: string): void {
    if (confirm !== 'DELETE' || !this.room || this.store.getState().pending) return;
    this.store.setState({ pending: true, error: null });
    this.room.send('account-delete', { confirm });
  }
  dispose(): void {
    this.disposed = true;
    this.room?.removeAllListeners();
    void this.room?.leave();
  }
}
