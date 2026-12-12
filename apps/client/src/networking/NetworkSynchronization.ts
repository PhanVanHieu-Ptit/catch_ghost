import { createStore } from 'zustand/vanilla';
import {
  applyStatePatches,
  chamberOrigin,
  interpolatePose,
  neutralInput,
  poseDistance,
  predictMovement,
} from '@da-hanh/game-core';
import { missionCatalog } from '@da-hanh/content';
import type {
  InputBatch,
  MatchState,
  MovementInput,
  NetworkPose,
  NetworkWorld,
  ReplicatedPlayer,
  RoomDelta,
  RoomKeyframe,
} from '@da-hanh/shared';

export interface NetworkMetrics {
  rtt: number | null;
  jitter: number;
  incomingRate: number;
  outgoingRate: number;
  incomingBytes: number;
  outgoingBytes: number;
  reconciliations: number;
  resyncs: number;
  pendingInputs: number;
  stale: boolean;
}
/** Transport-independent predictor/replica; clocks and delivery are injected for deterministic tests. */
export class NetworkSynchronization {
  readonly metrics = createStore<NetworkMetrics>(() => ({
    rtt: null,
    jitter: 0,
    incomingRate: 0,
    outgoingRate: 0,
    incomingBytes: 0,
    outgoingBytes: 0,
    reconciliations: 0,
    resyncs: 0,
    pendingInputs: 0,
    stale: false,
  }));
  state: MatchState | null = null;
  predicted: ReplicatedPlayer | null = null;
  playerId = '';
  private sequence = 0;
  private inputSequence = 0;
  private pending: MovementInput[] = [];
  private controls = neutralInput();
  private enabled = false;
  private samples: { time: number; world: NetworkWorld }[] = [];
  private receivedAt = -Infinity;
  private resyncAt = -Infinity;
  private stepAt = 0;
  private sendAt = 0;
  private statsAt = 0;
  private stats = { rx: 0, tx: 0, rxBytes: 0, txBytes: 0 };
  private correction = { x: 0, y: 0, z: 0, at: 0 };
  constructor(private readonly now: () => number = () => performance.now()) {}
  setControls(input: Omit<MovementInput, 'sequence'>): void {
    this.controls = { ...input, sequence: 0 };
  }
  enable(value: boolean): void {
    this.enabled = value;
    if (!value) this.controls = neutralInput();
  }
  measure(direction: 'rx' | 'tx', type: string, payload: unknown): void {
    this.stats[direction]++;
    this.stats[direction === 'rx' ? 'rxBytes' : 'txBytes'] += new TextEncoder().encode(
      JSON.stringify([type, payload]),
    ).byteLength;
  }
  pong(rtt: number): void {
    const previous = this.metrics.getState().rtt;
    this.metrics.setState({
      rtt,
      jitter:
        previous === null
          ? 0
          : this.metrics.getState().jitter * 0.8 + Math.abs(rtt - previous) * 0.2,
    });
  }
  keyframe(frame: RoomKeyframe): boolean {
    if (this.state?.id === frame.state.id && frame.sequence <= this.sequence) return false;
    if (this.state?.id !== frame.state.id) this.reset();
    this.sequence = frame.sequence;
    this.accept(frame.state);
    return true;
  }
  delta(delta: RoomDelta, resync: () => void): boolean {
    if (delta.roomId !== this.state?.id || delta.sequence <= this.sequence) return false;
    if (delta.base !== this.sequence) {
      this.requestResync(resync);
      return false;
    }
    try {
      const next = applyStatePatches(this.state, delta.patches);
      this.sequence = delta.sequence;
      this.accept(next);
      return true;
    } catch {
      this.requestResync(resync);
      return false;
    }
  }
  private accept(state: MatchState): void {
    const now = this.now();
    this.receivedAt = now;
    this.state = state;
    this.metrics.setState({ stale: false });
    const world = state.world,
      authoritative = world?.players[this.playerId];
    if (!world || !authoritative) return;
    const epochChanged = this.predicted?.epoch !== authoritative.epoch;
    if (epochChanged) {
      this.pending = [];
      this.controls = { ...neutralInput(), yaw: authoritative.yaw, pitch: authoritative.pitch };
      this.inputSequence = authoritative.acknowledgedInput;
      this.correction = { x: 0, y: 0, z: 0, at: now };
      this.stepAt = now;
    } else this.pending = this.pending.filter((i) => i.sequence > authoritative.acknowledgedInput);
    this.inputSequence = Math.max(this.inputSequence, authoritative.acknowledgedInput);
    let replay = authoritative;
    for (const input of this.pending) replay = this.predict(replay, input);
    if (this.predicted && !epochChanged && poseDistance(this.predicted, replay) > 0.02) {
      this.metrics.setState({ reconciliations: this.metrics.getState().reconciliations + 1 });
      const distance = poseDistance(this.predicted, replay);
      this.correction = {
        x: distance < 1 ? this.predicted.position.x - replay.position.x : 0,
        y: 0,
        z: distance < 1 ? this.predicted.position.z - replay.position.z : 0,
        at: now,
      };
    }
    this.predicted = replay;
    const last = this.samples[this.samples.length - 1];
    if (!last || world.time > last.time) this.samples.push({ time: world.time, world });
    else if (world.time === last.time)
      this.samples[this.samples.length - 1] = { time: world.time, world };
    if (this.samples.length > 32) this.samples.shift();
  }
  private predict(player: ReplicatedPlayer, input: MovementInput): ReplicatedPlayer {
    const settings = this.state!.network;
    const cargo = this.state!.mission?.cargo.find(
      (c) => c.custody === 'carried' && (c.owner === player.id || c.partnerId === player.id),
    );
    const speed =
      cargo && !cargo.partnerId
        ? settings.movementSpeed * (settings.cooperation?.soloCarryMultiplier ?? 1)
        : settings.movementSpeed;
    return predictMovement(
      player,
      cargo?.partnerId === player.id ? { ...input, moveX: 0, moveZ: 0 } : input,
      { ...settings, movementSpeed: speed },
      chamberOrigin(player.nodeId, missionCatalog.nodes),
      this.state!.world?.doors[player.nodeId],
    );
  }
  requestResync(send: () => void): void {
    if (this.now() - this.resyncAt < 500) return;
    this.resyncAt = this.now();
    this.metrics.setState({ resyncs: this.metrics.getState().resyncs + 1 });
    send();
  }
  /** Called by the transport's coarse timer, never React setState per frame. */
  pump(send: (batch: InputBatch) => void, resync: () => void): void {
    const now = this.now(),
      settings = this.state?.network;
    if (settings && this.predicted && this.state) {
      const stale = now - this.receivedAt > Math.max(1000, settings.inputTimeoutMs * 4);
      if (this.metrics.getState().stale !== stale) this.metrics.setState({ stale });
      if (stale) {
        this.controls = neutralInput();
        this.requestResync(resync);
      }
      const step = 1000 / settings.fixedStepHz;
      if (!this.stepAt) this.stepAt = now;
      let budget = 5;
      while (
        !stale &&
        ['Playing', 'Extracting'].includes(this.state.phase) &&
        now - this.stepAt >= step &&
        budget-- > 0
      ) {
        this.stepAt += step;
        if (this.pending.length >= settings.maxPendingInputs) {
          this.requestResync(resync);
          break;
        }
        const input = {
          ...(this.enabled ? this.controls : neutralInput()),
          sequence: ++this.inputSequence,
        };
        this.pending.push(input);
        this.predicted = this.predict(this.predicted, input);
      }
      if (now - this.stepAt > step * 5) this.stepAt = now;
      if (!stale && now - this.sendAt >= 1000 / settings.inputHz && this.pending.length) {
        this.sendAt = now;
        send({
          roomId: this.state.id,
          epoch: this.predicted.epoch,
          serverTick: this.state.world!.tick,
          inputs: this.pending.slice(-8),
        });
      }
    }
    const seconds = (now - this.statsAt) / 1000;
    if (seconds >= 1) {
      this.metrics.setState({
        incomingRate: this.stats.rx / seconds,
        outgoingRate: this.stats.tx / seconds,
        incomingBytes: this.stats.rxBytes / seconds,
        outgoingBytes: this.stats.txBytes / seconds,
        pendingInputs: this.pending.length,
      });
      this.stats = { rx: 0, tx: 0, rxBytes: 0, txBytes: 0 };
      this.statsAt = now;
    }
  }
  localPose(): ReplicatedPlayer | null {
    if (!this.predicted) return null;
    const weight = Math.max(0, 1 - (this.now() - this.correction.at) / 100);
    return {
      ...this.predicted,
      position: {
        x: this.predicted.position.x + this.correction.x * weight,
        y: this.predicted.position.y,
        z: this.predicted.position.z + this.correction.z * weight,
      },
    };
  }
  sample(id: string, kind: 'players' | 'ghosts'): NetworkPose | null {
    const latest = this.samples[this.samples.length - 1];
    if (!latest || !this.state?.world?.[kind][id]) return null;
    const renderAt =
      latest.time + (this.now() - this.receivedAt - this.state.network.interpolationMs) / 1000;
    let before = this.samples[0]!,
      after = latest;
    for (const sample of this.samples) {
      if (sample.time <= renderAt) before = sample;
      if (sample.time >= renderAt) {
        after = sample;
        break;
      }
    }
    const a = before.world[kind][id],
      b = after.world[kind][id];
    if (!a || !b) return b ?? a ?? null;
    if (kind === 'players' && (a as ReplicatedPlayer).epoch !== (b as ReplicatedPlayer).epoch)
      return b;
    if (poseDistance(a, b) > 8) return b;
    return interpolatePose(
      a,
      b,
      after.time === before.time ? 1 : (renderAt - before.time) / (after.time - before.time),
    );
  }
  suspend(): void {
    this.pending = [];
    this.controls = neutralInput();
    this.predicted = null;
    this.samples = [];
    this.metrics.setState({ pendingInputs: 0, stale: true });
  }
  reset(): void {
    this.state = null;
    this.predicted = null;
    this.sequence = 0;
    this.inputSequence = 0;
    this.pending = [];
    this.samples = [];
    this.controls = neutralInput();
    this.receivedAt = -Infinity;
  }
}
