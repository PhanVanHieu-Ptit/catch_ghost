import { createStore } from 'zustand/vanilla';
import { BaseSystem } from '@da-hanh/game-core';
import { baseCatalog, baseActionSchema, parseBaseState } from '@da-hanh/content';
import type {
  BaseAction,
  BaseError,
  BaseMissionGrant,
  BaseState,
  MissionSnapshot,
} from '@da-hanh/shared';
export const BASE_SAVE_KEY = 'da-hanh.base.v1';
interface StoragePort {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
type LockPort = (task: () => void) => Promise<void>;
interface BaseView {
  generation: number;
  state: BaseState;
  error: BaseError | 'corrupt' | 'storage' | null;
  conflict: boolean;
  corrupt: boolean;
  unsaved: boolean;
}
/** Local progress is never sent as authoritative account/online progress. */
export class LocalBaseController {
  private system = new BaseSystem(baseCatalog);
  private saved: string | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  readonly store = createStore<BaseView>(() => ({
    state: this.system.snapshot(),
    generation: 0,
    error: null,
    conflict: false,
    corrupt: false,
    unsaved: false,
  }));
  constructor(
    private readonly storage?: StoragePort,
    private readonly lock?: LockPort,
  ) {
    this.reload();
  }
  reload(): void {
    try {
      this.saved = this.storage?.getItem(BASE_SAVE_KEY) ?? null;
      this.system = new BaseSystem(
        baseCatalog,
        this.saved === null ? undefined : parseBaseState(JSON.parse(this.saved)),
      );
      this.store.setState({
        state: this.system.snapshot(),
        generation: this.store.getState().generation + 1,
        corrupt: false,
        conflict: false,
        unsaved: false,
        error: null,
      });
    } catch {
      this.store.setState({ corrupt: true, error: 'corrupt' });
    }
  }
  private transact(task: () => boolean): Promise<void> {
    const work = () => {
      const v = this.store.getState();
      if (v.corrupt || v.conflict) return;
      try {
        if (this.storage && this.storage.getItem(BASE_SAVE_KEY) !== this.saved) {
          this.store.setState({ conflict: true, error: 'stale' });
          return;
        }
      } catch {
        this.store.setState({ unsaved: true, error: 'storage' });
        return;
      }
      if (!task()) return;
      const state = this.system.snapshot();
      this.store.setState({ state });
      this.persist();
    };
    const next = this.queue.then(() => (this.lock ? this.lock(work) : work()));
    this.queue = next.catch(() => {
      this.store.setState({ unsaved: true, error: 'storage' });
    });
    return this.queue.then(() => undefined);
  }
  private persist(): void {
    try {
      if (!this.storage) throw new Error('Storage unavailable');
      const raw = JSON.stringify(this.system.snapshot());
      this.storage.setItem(BASE_SAVE_KEY, raw);
      this.saved = raw;
      this.store.setState({
        unsaved: false,
        error: this.store.getState().error === 'storage' ? null : this.store.getState().error,
      });
    } catch {
      this.store.setState({ unsaved: true, error: 'storage' });
    }
  }
  command(action: BaseAction, outsideMission = true): Promise<void> {
    return this.transact(() => {
      const parsed = baseActionSchema.safeParse(action);
      const error = parsed.success
        ? this.system.command(parsed.data, this.system.snapshot().revision, true, outsideMission)
        : 'invalid';
      this.store.setState({ error });
      return !error;
    });
  }
  advance(seconds: number): Promise<void> {
    if (!Number.isFinite(seconds) || seconds <= 0 || seconds > 0.25) return Promise.resolve();
    return this.transact(() => {
      let changed = false,
        remaining = seconds;
      while (remaining > 0.00001) {
        const dt = Math.min(1 / 30, remaining);
        changed = this.system.step(dt) || changed;
        remaining -= dt;
      }
      return changed;
    });
  }
  grant(grant: BaseMissionGrant): Promise<void> {
    return this.transact(() => this.system.grant(grant));
  }
  training(): Promise<void> {
    return this.transact(() => {
      const rev = this.system.snapshot().revision;
      this.system.completeTraining();
      return this.system.snapshot().revision !== rev;
    });
  }
  retrySave(): Promise<void> {
    return this.transact(() => true);
  }
  export(): string {
    return this.store.getState().corrupt
      ? (this.saved ?? '')
      : JSON.stringify(this.store.getState().state, null, 2);
  }
  restore(raw: string): Promise<void> {
    // Explicit import is also the recovery path for incompatible/corrupt saves.
    const next = this.queue.then(() => {
      const task = () => {
        try {
          const state = parseBaseState(JSON.parse(raw));
          const previous = this.storage?.getItem(BASE_SAVE_KEY) ?? null;
          this.system = new BaseSystem(baseCatalog, state);
          this.saved = previous;
          this.store.setState({
            state,
            generation: this.store.getState().generation + 1,
            corrupt: false,
            conflict: false,
            error: null,
          });
          this.persist();
        } catch {
          this.store.setState({ error: 'invalid' });
        }
      };
      return this.lock ? this.lock(task) : task();
    });
    this.queue = next.catch(() => {
      this.store.setState({ error: 'storage', unsaved: true });
    });
    return this.queue.then(() => undefined);
  }
}
/** Called only after the actual solo mission authority has produced a settled reward. */
export function baseGrantFromMission(s: MissionSnapshot, actorId: string): BaseMissionGrant | null {
  const m = s.manifest,
    r = s.rewards.find((r) => r.playerId === actorId),
    actor = m?.players.find((a) => a.id === actorId);
  if (!m || !r || !actor || s.phase !== 'Settlement') return null;
  return {
    missionId: m.missionId,
    credits: r.credits,
    research: r.research,
    exempt:
      m.training || m.outcome === 'SystemAbort' || m.gameMode?.definition.rewards.salvage === false,
    extracted: actor.status === 'Extracted',
    species: m.cargo
      .filter((c) => c.kind === 'spirit' && c.custody === 'extracted' && c.speciesId)
      .map((c) => c.speciesId!),
    artifacts: m.cargo
      .filter((c) => c.kind === 'artifact' && c.custody === 'extracted')
      .map((c) => c.id),
  };
}
let storage: StoragePort | undefined;
try {
  storage = globalThis.localStorage;
} catch {
  /* UI reports failed saves. */
}
const lock: LockPort | undefined =
  typeof navigator !== 'undefined' && navigator.locks
    ? (task) => navigator.locks.request(BASE_SAVE_KEY, task)
    : undefined;
export const localBase = new LocalBaseController(storage, lock);
