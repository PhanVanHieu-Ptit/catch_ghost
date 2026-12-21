import { createStore, type StoreApi } from 'zustand/vanilla';
import { ResourceScope } from '@da-hanh/game-core';

export type SessionState =
  | 'BOOT'
  | 'LOADING'
  | 'READY'
  | 'PLAYING'
  | 'EXTRACTING'
  | 'PAUSED'
  | 'RESULT'
  | 'ERROR'
  | 'DISPOSED';
type ResumableState = 'READY' | 'PLAYING' | 'EXTRACTING';
export interface LifecycleSnapshot {
  readonly state: SessionState;
  readonly resumeState: ResumableState | null;
}
const transitions: Record<SessionState, readonly SessionState[]> = {
  BOOT: ['LOADING', 'DISPOSED'],
  LOADING: ['READY', 'ERROR', 'DISPOSED'],
  READY: ['PLAYING', 'PAUSED', 'RESULT', 'ERROR', 'DISPOSED'],
  PLAYING: ['EXTRACTING', 'PAUSED', 'RESULT', 'ERROR', 'DISPOSED'],
  EXTRACTING: ['PLAYING', 'PAUSED', 'RESULT', 'ERROR', 'DISPOSED'],
  PAUSED: ['READY', 'PLAYING', 'EXTRACTING', 'RESULT', 'ERROR', 'DISPOSED'],
  RESULT: ['ERROR', 'DISPOSED'],
  ERROR: ['DISPOSED'],
  DISPOSED: [],
};

/** Shared policy for the existing solo scene owners; never persisted with a player profile. */
export class SessionLifecycle {
  private static active: SessionLifecycle | null = null;
  readonly resources = new ResourceScope();
  private readonly writable = createStore<LifecycleSnapshot>(() => ({
    state: 'BOOT',
    resumeState: null,
  }));
  readonly store: Pick<StoreApi<LifecycleSnapshot>, 'getState' | 'getInitialState' | 'subscribe'> =
    this.writable;

  private constructor() {}

  static begin(signal: AbortSignal): SessionLifecycle {
    if (signal.aborted) throw new Error('Session canceled');
    if (this.active) throw new Error('A game session is already active');
    const lifecycle = new SessionLifecycle();
    this.active = lifecycle;
    lifecycle.transition('LOADING');
    const abort = () => lifecycle.dispose();
    signal.addEventListener('abort', abort, { once: true });
    lifecycle.resources.defer(() => signal.removeEventListener('abort', abort));
    return lifecycle;
  }

  get running(): boolean {
    return this.state === 'PLAYING' || this.state === 'EXTRACTING';
  }
  get state(): SessionState {
    return this.store.getState().state;
  }
  /** Invalid, duplicate and late transitions have no effects. Resume restores the exact phase. */
  transition(next: SessionState): boolean {
    const { state, resumeState } = this.store.getState();
    if (!transitions[state].includes(next)) return false;
    if (state === 'PAUSED' && ['READY', 'PLAYING', 'EXTRACTING'].includes(next)) {
      if (next !== resumeState) return false;
    }
    this.writable.setState({
      state: next,
      resumeState: next === 'PAUSED' ? (state as ResumableState) : null,
    });
    if (next === 'ERROR' || next === 'DISPOSED') this.cleanup();
    return true;
  }
  start(): boolean {
    if (this.state === 'PAUSED' && this.store.getState().resumeState === 'READY') {
      this.writable.setState({ resumeState: 'PLAYING' });
      return true;
    }
    return this.state === 'READY' && this.transition('PLAYING');
  }
  setPaused(paused: boolean): void {
    if (paused) this.transition('PAUSED');
    else {
      const { state, resumeState } = this.store.getState();
      if (state === 'PAUSED' && resumeState) this.transition(resumeState);
    }
  }
  private cleanup(): void {
    try {
      this.resources.dispose();
    } finally {
      if (SessionLifecycle.active === this) SessionLifecycle.active = null;
    }
  }
  fail(): void {
    this.transition('ERROR');
  }
  dispose(): void {
    this.transition('DISPOSED');
  }
}
