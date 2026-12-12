import {
  captureChallenges,
  type CaptureAction,
  type CaptureCommand,
  type CaptureEnvironment,
  type CaptureProgress,
  type CaptureResult,
  type CaptureRules,
  type CaptureSnapshot,
  type CaptureTuning,
  type CaptureWorld,
  type GhostDefinition,
} from '@da-hanh/shared';

export function deriveCaptureRules(
  tuning: CaptureTuning,
  ghost: GhostDefinition,
  env: CaptureEnvironment,
  players: number,
): CaptureRules {
  if (
    !Number.isFinite(env.anomaly) ||
    env.anomaly < 0 ||
    env.anomaly > 1 ||
    !Number.isInteger(players) ||
    players < 1 ||
    players > 4
  )
    throw new Error('Invalid trusted capture environment');
  const difficulty = Math.min(
    tuning.maxDifficulty,
    Math.max(
      1,
      1 +
        tuning.species[ghost.ability] +
        tuning.rarity[env.rarity] +
        env.anomaly * tuning.anomalyWeight +
        tuning.equipment[env.equipment] +
        tuning.spiritState[env.spiritState] +
        (players - 1) * tuning.partyWeight,
    ),
  );
  return {
    ...tuning.base,
    version: tuning.version,
    difficulty,
    tolerance: tuning.base.tolerance / difficulty,
    lockSeconds: tuning.base.lockSeconds * difficulty,
    symbolCount: tuning.base.symbolCount + Math.floor(difficulty - 1),
    beatWindow: tuning.base.beatWindow / Math.sqrt(difficulty),
  };
}
interface Operator {
  frequency: number;
  phase: number;
  ready: boolean;
  sequence: number;
}
/** One ghost and one custody transaction. The platform owns clocks, equipment and transport. */
export class CaptureSession {
  private time = 0;
  private attempt = 1;
  private primary: string | null = null;
  private deadline: number | null = null;
  private retryAt = 0;
  private reserved = false;
  private disposed = false;
  private scanning = false;
  private stabilizing = false;
  private invalidSeconds = 0;
  private revision = 0;
  private result: CaptureResult | null = null;
  private feedback: CaptureSnapshot['feedback'] = 'ready';
  private identifiedAs: string | null = null;
  private evidence: GhostDefinition['evidence'] = [];
  private rules: CaptureRules;
  private environment: CaptureEnvironment;
  private readonly operators = new Map<string, Operator>();
  private nextBeatAt: number | null = null;
  private lastBeat = -Infinity;
  private readonly progress: { -readonly [K in keyof CaptureProgress]: CaptureProgress[K] } = {
    stage: 'detect',
    challenge: null,
    scan: 0,
    stability: 0,
    lock: 0,
    coherence: 0,
    symbolIndex: 0,
    beats: 0,
    mistakes: 0,
  };
  constructor(
    readonly id: string,
    readonly ghostId: string,
    private readonly ghost: GhostDefinition,
    private readonly tuning: CaptureTuning,
    private readonly world: CaptureWorld,
    readonly assistedRhythm = true,
  ) {
    this.environment = { ...world.environment() };
    this.rules = deriveCaptureRules(tuning, ghost, this.environment, 1);
  }
  join(actorId: string): boolean {
    if (
      this.disposed ||
      this.reserved ||
      this.result?.outcome === 'captured' ||
      this.operators.has(actorId) ||
      this.operators.size >= 4
    )
      return false;
    this.operators.set(actorId, { frequency: 0.5, phase: 0, ready: false, sequence: -1 });
    return true;
  }
  leave(actorId: string): void {
    this.operators.delete(actorId);
    if (actorId === this.primary && !this.result) this.finish('disconnected');
  }
  private valid(actorId: string): boolean {
    const f = this.world.facts(actorId);
    return Boolean(
      f?.connected &&
      f.active &&
      f.freeHands &&
      Number.isFinite(f.battery) &&
      f.battery > 0 &&
      f.inRange &&
      f.lineOfSight,
    );
  }
  private aligned(op: Operator): boolean {
    return Math.abs(op.frequency - this.ghost.capture.frequency) <= this.rules.tolerance + 1e-9;
  }
  private get phaseTarget(): number {
    return ({ rolling: 0.25, held: 0.5, alternating: 0.75 } as const)[this.ghost.capture.recipe];
  }
  private get symbols(): number[] {
    const seed = Math.round(this.ghost.capture.frequency * 100) + this.attempt;
    return Array.from({ length: this.rules.symbolCount }, (_, i) => (seed + i * 3 + i * i) % 4);
  }
  private emit(feedback: CaptureSnapshot['feedback']): void {
    this.feedback = feedback;
    this.revision++;
  }
  private finish(outcome: CaptureResult['outcome']): void {
    if (this.result) return;
    const sealedId = outcome === 'captured' ? `${this.id}/seal` : null;
    this.result = {
      sessionId: this.id,
      attempt: this.attempt,
      outcome,
      at: this.time,
      sealedId,
      reward: sealedId
        ? {
            id: `${sealedId}/reward`,
            credits: Math.round(this.tuning.rewards.credits * this.rules.difficulty),
            research: this.tuning.rewards.research,
            status: 'pending-extraction',
          }
        : null,
    };
    if (this.reserved && this.primary) this.world.release(this.ghostId, this.primary);
    this.reserved = false;
    this.progress.stage = 'ended';
    this.retryAt = this.time + this.rules.retrySeconds;
    this.emit(outcome);
  }
  private mistake(): void {
    this.progress.mistakes++;
    this.emit('incorrect');
    if (this.progress.mistakes >= this.rules.maxMistakes) this.finish('mistakes');
  }
  command(actorId: string, command: CaptureCommand): boolean {
    const op = this.operators.get(actorId);
    if (
      this.disposed ||
      !op ||
      command.sessionId !== this.id ||
      command.attempt !== this.attempt ||
      !Number.isSafeInteger(command.sequence) ||
      command.sequence <= op.sequence ||
      command.sequence < 0
    )
      return false;
    op.sequence = command.sequence;
    const action = command.action;
    if (action.type === 'retry') {
      if (
        !this.result ||
        this.result.outcome === 'captured' ||
        this.time + 1e-9 < this.retryAt ||
        !this.valid(actorId)
      )
        return false;
      this.attempt++;
      this.result = null;
      this.primary = actorId;
      this.deadline = this.time + this.rules.timeoutSeconds;
      this.scanning = this.stabilizing = false;
      this.invalidSeconds = 0;
      this.nextBeatAt = null;
      Object.assign(this.progress, {
        stage: this.identifiedAs ? 'stabilize' : this.evidence.length ? 'identify' : 'scan',
        challenge: null,
        stability: 0,
        lock: 0,
        coherence: 0,
        symbolIndex: 0,
        beats: 0,
        mistakes: 0,
      });
      for (const o of this.operators.values()) o.ready = false;
      this.emit('retry');
      return true;
    }
    if (this.result) return false;
    if (action.type === 'cancel' && actorId === this.primary) {
      this.finish('cancelled');
      return true;
    }
    if (!this.valid(actorId)) return false;
    if (action.type === 'detect' && this.progress.stage === 'detect') {
      this.primary = actorId;
      this.deadline = this.time + this.rules.timeoutSeconds;
      this.progress.stage = 'scan';
      this.emit('accepted');
      return true;
    }
    if (action.type === 'adjust') {
      if (![action.frequency, action.phase].every((v) => Number.isFinite(v) && v >= 0 && v <= 1))
        return false;
      op.frequency = action.frequency;
      op.phase = action.phase;
      op.ready = false;
      return true;
    }
    if (action.type === 'ready' && this.progress.challenge === 'cooperative') {
      op.ready = this.aligned(op);
      this.emit(op.ready ? 'accepted' : 'blocked');
      return op.ready;
    }
    if (actorId !== this.primary) return false;
    if (['symbol', 'beat', 'seal'].includes(action.type) && !this.aligned(op)) {
      this.emit('blocked');
      return false;
    }
    return this.primaryAction(actorId, action, op);
  }
  private primaryAction(actorId: string, action: CaptureAction, op: Operator): boolean {
    const p = this.progress;
    if (action.type === 'cancel') {
      this.finish('cancelled');
      return true;
    }
    if (action.type === 'scan' && p.stage === 'scan') {
      this.scanning = true;
      return true;
    }
    if (action.type === 'identify' && p.stage === 'identify') {
      if (action.speciesId !== this.ghost.id) {
        this.mistake();
        return false;
      }
      this.identifiedAs = this.ghost.id;
      p.stage = 'stabilize';
      this.emit('accepted');
      return true;
    }
    if (action.type === 'stabilize' && p.stage === 'stabilize') {
      this.stabilizing = true;
      return true;
    }
    if (action.type === 'start' && p.stage === 'tune') {
      if (!this.aligned(op) || !this.world.reserve(this.ghostId, actorId)) {
        this.emit('blocked');
        return false;
      }
      this.reserved = true;
      this.environment = { ...this.world.environment() };
      this.rules = deriveCaptureRules(
        this.tuning,
        this.ghost,
        this.environment,
        this.operators.size,
      );
      p.stage = 'challenge';
      p.challenge = 'frequency';
      this.emit('accepted');
      return true;
    }
    if (action.type === 'symbol' && p.challenge === 'symbols') {
      if (!Number.isInteger(action.symbol) || action.symbol < 0 || action.symbol > 3) return false;
      if (action.symbol !== this.symbols[p.symbolIndex]) {
        p.symbolIndex = 0;
        this.mistake();
        return false;
      }
      p.symbolIndex++;
      this.emit('accepted');
      if (p.symbolIndex === this.rules.symbolCount) this.nextChallenge();
      return true;
    }
    if (action.type === 'beat' && p.challenge === 'rhythm' && this.nextBeatAt !== null) {
      // Authority receipt time only. Accessibility mode retains spacing but removes a reflex deadline.
      if (
        (this.assistedRhythm && this.time < this.lastBeat + this.rules.beatWindow * 2) ||
        (!this.assistedRhythm &&
          Math.abs(this.time - this.nextBeatAt) > this.rules.beatWindow + 1e-9)
      ) {
        this.mistake();
        return false;
      }
      p.beats++;
      this.lastBeat = this.time;
      this.nextBeatAt = this.time + this.rules.beatSeconds;
      this.emit('beat');
      if (p.beats === this.rules.rhythmBeats) this.nextChallenge();
      return true;
    }
    if (action.type === 'seal' && p.stage === 'seal') {
      if (!this.reserved || !this.world.seal(this.ghostId, actorId, `${this.id}/seal`)) {
        this.finish('custody');
        return false;
      }
      this.finish('captured');
      return true;
    }
    return false;
  }
  private nextChallenge(): void {
    const index = captureChallenges.indexOf(this.progress.challenge!);
    this.progress.coherence = ((index + 1) / captureChallenges.length) * 100;
    this.progress.lock = 0;
    this.progress.challenge = captureChallenges[index + 1] ?? null;
    if (!this.progress.challenge) this.progress.stage = 'seal';
    if (this.progress.challenge === 'rhythm') {
      this.nextBeatAt = this.time + this.rules.beatSeconds;
      this.lastBeat = this.time - this.rules.beatSeconds;
    } else this.nextBeatAt = null;
    this.emit('locked');
  }
  step(seconds: number): void {
    if (!Number.isFinite(seconds) || seconds <= 0 || seconds > 0.1)
      throw new Error('Capture requires a fixed tick <= 100 ms');
    if (this.disposed) return;
    this.time += seconds;
    if (this.result || this.primary === null) return;
    if (this.deadline !== null && this.time + 1e-9 >= this.deadline) {
      this.finish('timeout');
      return;
    }
    const facts = this.world.facts(this.primary);
    if (!facts?.connected) {
      this.finish('disconnected');
      return;
    }
    if (!facts.active || !Number.isFinite(facts.battery) || facts.battery <= 0) {
      this.finish('conditions');
      return;
    }
    if (!this.valid(this.primary)) {
      this.invalidSeconds += seconds;
      if (this.invalidSeconds > this.rules.graceSeconds) {
        this.progress.lock = Math.max(
          0,
          this.progress.lock - (this.rules.decayPerSecond * seconds) / 100,
        );
      }
      if (this.feedback !== 'blocked') this.emit('blocked');
      return;
    }
    this.invalidSeconds = 0;
    const p = this.progress;
    if (p.stage !== 'detect' && p.stage !== 'identify') this.world.drain(this.primary, seconds);
    if (p.stage === 'scan' && this.scanning) {
      p.scan = Math.min(1, p.scan + seconds / this.rules.scanSeconds);
      if (p.scan >= 1 - 1e-9) {
        this.evidence = this.ghost.evidence;
        p.stage = 'identify';
        this.emit('accepted');
      }
    }
    if (p.stage === 'stabilize' && this.stabilizing) {
      p.stability = Math.min(1, p.stability + seconds / this.rules.stabilizeSeconds);
      if (p.stability >= 1 - 1e-9) {
        p.stage = 'tune';
        this.emit('accepted');
      }
    }
    if (p.stage !== 'challenge') return;
    const op = this.operators.get(this.primary)!;
    if (
      p.challenge === 'rhythm' &&
      !this.assistedRhythm &&
      this.nextBeatAt !== null &&
      this.time > this.nextBeatAt + this.rules.beatWindow
    ) {
      this.nextBeatAt = this.time + this.rules.beatSeconds;
      this.mistake();
      return;
    }
    const helpers = [...this.operators].filter(
      ([id, o]) => id !== this.primary && this.valid(id) && this.aligned(o),
    );
    const aligned = this.aligned(op);
    const valid =
      p.challenge === 'frequency'
        ? aligned
        : p.challenge === 'waveform'
          ? aligned && Math.abs(op.phase - this.phaseTarget) <= this.rules.tolerance + 1e-9
          : p.challenge === 'cooperative'
            ? aligned &&
              op.ready &&
              [...this.operators].every(([id, o]) => this.valid(id) && o.ready && this.aligned(o))
            : false;
    if (['frequency', 'waveform', 'cooperative'].includes(p.challenge!)) {
      if (valid) {
        for (const [id] of helpers) this.world.drain(id, seconds);
        p.lock = Math.min(
          1,
          p.lock +
            (seconds / this.rules.lockSeconds) *
              (1 +
                Math.min(
                  this.rules.helperCap,
                  helpers.length * this.rules.helperBonus +
                    Math.max(0, Math.min(0.2, this.world.supportBonus?.() ?? 0)),
                )),
        );
        if (p.lock >= 1 - 1e-9) this.nextChallenge();
      } else {
        p.lock = Math.max(0, p.lock - (seconds * this.rules.decayPerSecond) / 100);
      }
    }
  }
  snapshot(): CaptureSnapshot {
    return {
      sessionId: this.id,
      attempt: this.attempt,
      time: this.time,
      deadline: this.deadline,
      retryAt: this.retryAt,
      primary: this.primary,
      progress: { ...this.progress },
      rules: { ...this.rules },
      environment: { ...this.environment },
      evidence: this.evidence.map((e) => ({ ...e })),
      identifiedAs: this.identifiedAs,
      target: this.identifiedAs
        ? {
            frequency: this.ghost.capture.frequency,
            phase: this.phaseTarget,
            symbols: this.symbols,
          }
        : null,
      nextBeatAt: this.nextBeatAt,
      assistedRhythm: this.assistedRhythm,
      actors: [...this.operators].map(([id, o]) => ({
        id,
        frequency: o.frequency,
        phase: o.phase,
        ready: o.ready,
        valid: this.valid(id),
      })),
      result: this.result
        ? { ...this.result, reward: this.result.reward ? { ...this.result.reward } : null }
        : null,
      feedback: this.feedback,
      revision: this.revision,
    };
  }
  dispose(): void {
    if (this.disposed) return;
    if (!this.result && this.primary) this.finish('cancelled');
    this.disposed = true;
    this.operators.clear();
  }
}
