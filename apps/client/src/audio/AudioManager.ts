import type { PrototypeEvent } from '@da-hanh/game-core';
import type { ArtifactDefinition, Vector3 } from '@da-hanh/shared';
import {
  audioBuses,
  audioDefaults,
  audioLimits,
  parseAudioVolumes,
  soundRecipes,
  type AudioBus,
  type AudioVolumes,
  type FootstepMaterial,
  type MusicState,
  type SoundId,
  type SoundRecipe,
} from './config.js';
import { signalForSound, type AudioSignal } from './signals.js';

interface Voice {
  gain: GainNode;
  filter: BiquadFilterNode;
  panner: PannerNode;
  source: AudioBufferSourceNode | null;
  priority: number;
  started: number;
  position: Vector3 | undefined;
  occluded: boolean;
}
interface Bed {
  source: AudioBufferSourceNode;
  gain: GainNode;
}
export interface PlayOptions {
  position?: Vector3;
  occluded?: boolean;
  priority?: number;
  caption?: boolean;
  recipe?: SoundRecipe;
}
const listeners = new Set<() => void>();
const managers: AudioManager[] = [];
let userEnabled = false;
/** Shared user intent; scene/visibility suspension must not change this choice. */
export function audioEnabled(): boolean {
  return userEnabled;
}
export async function setAudioEnabled(enabled: boolean, manager = activeAudio()): Promise<boolean> {
  userEnabled = enabled;
  if (!enabled) {
    for (const current of managers) current.mute();
    return false;
  }
  return manager?.unlock() ?? false;
}
export function resumeAudio(manager = activeAudio()): void {
  if (userEnabled && manager && !manager.running) void manager.unlock();
}
let defaults = { ...audioDefaults };
export function activeAudio(): AudioManager | undefined {
  return managers.at(-1);
}
export function subscribeAudio(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
function notify(): void {
  for (const listener of listeners) listener();
}
export function configureAudio(volumes: AudioVolumes): void {
  defaults = parseAudioVolumes(volumes);
  for (const manager of managers) manager.setVolumes(defaults);
}

/** Scene-owned lazy context. Reusable graph slots and PCM; sources are single-use Web Audio nodes. */
export class AudioManager {
  private context: AudioContext | undefined;
  private master: GainNode | undefined;
  private compressor: DynamicsCompressorNode | undefined;
  private readonly buses = new Map<AudioBus, GainNode>();
  private readonly mix = new Map<'music' | 'ambient', GainNode>();
  private readonly pool: Voice[] = [];
  private readonly buffers = new Map<string, AudioBuffer>();
  private bytes = 0;
  private beds: Bed[] = [];
  private disposed = false;
  private scenePaused = false;
  private wantedRunning = false;
  private resumeAfterScene = false;
  private epoch = 0;
  private serial = 0;
  private volumes = { ...defaults };
  private listener: Vector3 = { x: 0, y: 1.6, z: 0 };
  private yaw = 0;
  private signals: AudioSignal[] = [];
  private music: MusicState = 'calm';
  private appliedMusic: MusicState | undefined;
  private ducked = false;
  private duckUntil = 0;
  private occlusionQuery: ((from: Vector3, to: Vector3) => boolean) | undefined;
  constructor(private readonly contextFactory: () => AudioContext = () => new AudioContext()) {
    activeAudio()?.pause();
    managers.push(this);
    notify();
  }
  get volume(): number {
    return this.volumes.master;
  }
  get suspendedByScene(): boolean {
    return this.scenePaused;
  }
  get running(): boolean {
    return this.context?.state === 'running';
  }
  get diagnostics() {
    return {
      voices: this.pool.filter((v) => v.source).length,
      slots: this.pool.length,
      beds: this.beds.length,
      bufferBytes: this.bytes,
      buffers: this.buffers.size,
      state: this.context?.state ?? 'locked',
      disposed: this.disposed,
    };
  }
  getSignals(): readonly AudioSignal[] {
    return this.signals.filter((s) => s.expires > performance.now());
  }
  setVolume(value: number): void {
    this.setVolumes({ ...this.volumes, master: value });
  }
  setVolumes(volumes: AudioVolumes): void {
    this.volumes = parseAudioVolumes(volumes);
    if (this.context && this.master) this.ramp(this.master.gain, this.volumes.master, 0.04);
    for (const [bus, node] of this.buses) this.ramp(node.gain, this.volumes[bus], 0.04);
  }
  private ramp(param: AudioParam, value: number, duration: number): void {
    const now = this.context!.currentTime;
    // Hold an in-progress fade when supported, so rapid transitions do not jump.
    if (typeof param.cancelAndHoldAtTime === 'function') param.cancelAndHoldAtTime(now);
    else {
      param.cancelScheduledValues(now);
      param.setValueAtTime(param.value, now);
    }
    param.linearRampToValueAtTime(value, now + duration);
  }
  async unlock(): Promise<boolean> {
    if (this.disposed || this.scenePaused) return false;
    this.wantedRunning = true;
    const epoch = this.epoch;
    try {
      if (!this.context) {
        const ctx = this.contextFactory();
        this.context = ctx;
        this.master = ctx.createGain();
        this.master.gain.value = this.volumes.master;
        this.compressor = ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -12;
        this.compressor.knee.value = 12;
        this.compressor.ratio.value = 8;
        this.compressor.attack.value = 0.006;
        this.compressor.release.value = 0.2;
        this.master.connect(this.compressor);
        this.compressor.connect(ctx.destination);
        for (const bus of audioBuses) {
          if (bus === 'master') continue;
          const gain = ctx.createGain();
          gain.gain.value = this.volumes[bus];
          gain.connect(this.master);
          this.buses.set(bus, gain);
          if (bus === 'music' || bus === 'ambient') {
            const mix = ctx.createGain();
            mix.connect(gain);
            this.mix.set(bus, mix);
          }
        }
      }
      const ctx = this.context;
      await ctx.resume();
      if (this.disposed || epoch !== this.epoch || ctx !== this.context) {
        if (!this.wantedRunning && ctx.state === 'running') await ctx.suspend();
        return false;
      }
      this.setListener(this.listener, this.yaw);
      if (ctx.state === 'running' && !this.beds.length) this.startBeds();
      this.setVolumes(this.volumes);
      notify();
      return ctx.state === 'running';
    } catch {
      notify();
      return false;
    }
  }
  setListener(position: Vector3, yaw = 0): void {
    this.listener = { ...position };
    this.yaw = yaw;
    const l = this.context?.listener;
    if (l) {
      l.positionX.value = position.x;
      l.positionY.value = position.y;
      l.positionZ.value = position.z;
      l.forwardX.value = -Math.sin(yaw);
      l.forwardY.value = 0;
      l.forwardZ.value = -Math.cos(yaw);
      l.upX.value = 0;
      l.upY.value = 1;
      l.upZ.value = 0;
    }
    for (const voice of this.pool) if (voice.source && voice.position) this.spatial(voice);
    if (this.context && this.ducked && this.context.currentTime > this.duckUntil) this.unduck();
  }
  setOcclusionQuery(query: (from: Vector3, to: Vector3) => boolean): void {
    this.occlusionQuery = query;
  }
  private spatial(voice: Voice): void {
    const p = voice.position!;
    voice.panner.positionX.value = p.x;
    voice.panner.positionY.value = p.y;
    voice.panner.positionZ.value = p.z;
    const blocked = voice.occluded || this.occlusionQuery?.(this.listener, p);
    voice.filter.frequency.setTargetAtTime(blocked ? 850 : 18000, this.context!.currentTime, 0.05);
    // Filter also reduces energy naturally; gain is left to the user bus and envelope.
  }
  play(id: SoundId, options: PlayOptions = {}): void {
    if (this.disposed) return;
    const position = options.position;
    if (
      position &&
      Math.hypot(
        position.x - this.listener.x,
        position.y - this.listener.y,
        position.z - this.listener.z,
      ) > audioLimits.range
    )
      return;
    const key = signalForSound[id];
    if (key && options.caption !== false) {
      const dx = (position?.x ?? this.listener.x) - this.listener.x,
        dz = (position?.z ?? this.listener.z) - this.listener.z;
      const side = dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw),
        forward = -dx * Math.sin(this.yaw) - dz * Math.cos(this.yaw);
      const direction: AudioSignal['direction'] =
        Math.hypot(dx, dz) < 2
          ? 'near'
          : Math.abs(side) > Math.abs(forward)
            ? side < 0
              ? 'left'
              : 'right'
            : forward < 0
              ? 'behind'
              : 'ahead';
      this.signals = [
        ...this.getSignals().filter((s) => s.key !== key),
        {
          id: ++this.serial,
          key,
          direction,
          expires: performance.now() + (id === 'windup' ? 1000 : 2400),
        },
      ].slice(-audioLimits.captions);
      notify();
    }
    const critical = ['windup', 'chase', 'alert', 'extraction', 'capture', 'countdown'].includes(
      id,
    );
    this.tone(
      options.recipe ?? soundRecipes[id],
      'sfx',
      { ...options, priority: options.priority ?? (critical ? 3 : id === 'ui' ? 0 : 1) },
      options.recipe ? `${id}-${JSON.stringify(options.recipe)}` : id,
    );
    if (critical && this.context && this.running) {
      this.duckUntil = this.context.currentTime + 1.2;
      this.ducked = true;
      for (const [bus, gain] of this.mix) this.ramp(gain.gain, bus === 'music' ? 0.3 : 0.55, 0.06);
    }
  }
  footstep(material: FootstepMaterial, position?: Vector3): void {
    this.play(material, { ...(position ? { position } : {}), caption: false, priority: 0 });
  }
  cue(event: PrototypeEvent, options: PlayOptions = {}): void {
    if (event === 'footstep') {
      this.footstep('concrete', options.position);
      return;
    }
    const id: SoundId =
      event === 'door'
        ? 'door'
        : event === 'finish'
          ? 'extraction'
          : event === 'pickup'
            ? 'artifact'
            : event === 'blocked' || event === 'damage'
              ? 'blocked'
              : 'equipment';
    this.play(id, options);
  }
  artifact(audio: ArtifactDefinition['audio'], position?: Vector3): void {
    this.play('artifact', { ...(position ? { position } : {}), priority: 2, recipe: audio });
  }

  private tone(
    recipe: SoundRecipe,
    bus: Exclude<AudioBus, 'master'>,
    options: PlayOptions,
    key: string,
  ): void {
    const ctx = this.context;
    if (!ctx || !this.running || !this.buses.get(bus)) return;
    let buffer = this.buffer(key, recipe);
    if (!buffer && (options.priority ?? 1) === 3) {
      for (const candidate of [...this.pool].sort((a, b) => a.priority - b.priority)) {
        if (!candidate.source || candidate.priority >= 3) continue;
        this.release(candidate);
        buffer = this.buffer(key, recipe);
        if (buffer) break;
      }
    }
    if (!buffer) return;
    let voice = this.pool.find((v) => !v.source);
    if (!voice && this.pool.length < audioLimits.voices) {
      const gain = ctx.createGain(),
        filter = ctx.createBiquadFilter(),
        panner = ctx.createPanner();
      filter.type = 'lowpass';
      panner.panningModel = 'equalpower';
      panner.distanceModel = 'inverse';
      panner.refDistance = 1.5;
      panner.rolloffFactor = 1.1;
      panner.maxDistance = audioLimits.range;
      gain.connect(filter);
      filter.connect(panner);
      voice = {
        gain,
        filter,
        panner,
        source: null,
        priority: 0,
        started: 0,
        position: undefined,
        occluded: false,
      };
      this.pool.push(voice);
    }
    if (!voice) {
      voice = [...this.pool].sort((a, b) => a.priority - b.priority || a.started - b.started)[0]!;
      if (voice.priority > (options.priority ?? 1)) return;
      this.release(voice);
    }
    const slot = voice,
      source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(slot.gain);
    slot.priority = options.priority ?? 1;
    slot.started = ++this.serial;
    slot.position = options.position ? { ...options.position } : undefined;
    slot.occluded = options.occluded ?? false;
    slot.panner.disconnect();
    slot.panner.connect(this.buses.get(bus)!);
    if (slot.position) this.spatial(slot);
    else {
      slot.panner.positionX.value = this.listener.x;
      slot.panner.positionY.value = this.listener.y;
      slot.panner.positionZ.value = this.listener.z;
      slot.filter.frequency.value = 18000;
    }
    slot.gain.gain.cancelScheduledValues(ctx.currentTime);
    slot.gain.gain.setValueAtTime(1, ctx.currentTime);
    slot.source = source;
    source.onended = () => {
      if (slot.source === source) this.release(slot, false);
    };
    source.start();
  }
  private release(voice: Voice, stop = true): void {
    if (voice.source) {
      voice.source.onended = null;
      if (stop) voice.source.stop();
      voice.source.disconnect();
      voice.source.buffer = null;
      voice.source = null;
    }
  }
  private buffer(key: string, recipe: SoundRecipe, loop = false): AudioBuffer | undefined {
    const cached = this.buffers.get(key);
    if (cached) return cached;
    const sampleRate = 24000,
      frames = Math.ceil(recipe.duration * sampleRate),
      size = frames * Float32Array.BYTES_PER_ELEMENT;
    if (!Number.isFinite(size) || size <= 0 || size > audioLimits.bufferBytes) return undefined;
    // Every active buffer stays in the cache: PCM accounting includes playing voices and beds.
    const inUse = new Set([
      ...this.pool.map((v) => v.source?.buffer),
      ...this.beds.map((b) => b.source.buffer),
    ]);
    for (const [oldKey, oldBuffer] of this.buffers) {
      if (this.bytes + size <= audioLimits.bufferBytes) break;
      if (!inUse.has(oldBuffer)) {
        this.buffers.delete(oldKey);
        this.bytes -= oldBuffer.length * Float32Array.BYTES_PER_ELEMENT;
      }
    }
    if (this.bytes + size > audioLimits.bufferBytes) return undefined;
    const buffer = this.context!.createBuffer(1, frames, sampleRate),
      pcm = buffer.getChannelData(0);
    let phase = 0,
      seed = 13;
    for (let i = 0; i < frames; i++) {
      const t = i / frames,
        note =
          recipe.notes?.[Math.min(recipe.notes.length - 1, Math.floor(t * recipe.notes.length))],
        frequency =
          note ??
          recipe.frequency + ((recipe.endFrequency ?? recipe.frequency) - recipe.frequency) * t;
      phase += frequency / sampleRate;
      const sine = Math.sin(phase * Math.PI * 2),
        triangle = (2 / Math.PI) * Math.asin(sine);
      const wave =
        recipe.waveform === 'triangle'
          ? triangle
          : recipe.waveform === 'square'
            ? Math.tanh(sine * 3)
            : recipe.waveform === 'sawtooth'
              ? triangle * 0.6 + sine * 0.4
              : sine;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const noise = (seed / 4294967296) * 2 - 1;
      const envelope = loop
        ? Math.min(1, t / 0.01, (1 - t) / 0.01) * (0.65 + 0.35 * Math.sin(Math.PI * t) ** 2)
        : Math.min(1, t / 0.04) * (1 - t) ** 2;
      const pulse = recipe.pulses ? 0.25 + 0.75 * Math.sin(Math.PI * t * recipe.pulses) ** 2 : 1;
      pcm[i] =
        ((1 - (recipe.noise ?? 0)) * wave + (recipe.noise ?? 0) * noise) *
        recipe.gain *
        envelope *
        pulse *
        (note === 0
          ? 0
          : note !== undefined
            ? Math.sin(Math.PI * ((t * recipe.notes!.length) % 1)) ** 2
            : 1);
    }
    this.buffers.set(key, buffer);
    this.bytes += size;
    return buffer;
  }
  private startBeds(): void {
    const ctx = this.context!;
    const recipes: SoundRecipe[] = [
      {
        frequency: 110,
        duration: 4,
        gain: 0.06,
        waveform: 'sine',
        notes: [110, 0, 164.81, 146.83, 0, 110, 0, 123.47],
      },
      {
        frequency: 165,
        duration: 4,
        gain: 0.045,
        waveform: 'triangle',
        notes: [164.81, 0, 174.61, 164.81, 0, 146.83, 164.81, 0],
      },
      {
        frequency: 220,
        duration: 4,
        gain: 0.045,
        waveform: 'triangle',
        notes: [110, 220, 110, 233.08, 110, 220, 110, 246.94],
        pulses: 16,
      },
      {
        frequency: 330,
        duration: 4,
        gain: 0.045,
        waveform: 'sine',
        notes: [220, 277.18, 329.63, 0, 220, 277.18, 329.63, 440],
      },
      { frequency: 55, duration: 4, gain: 0.045, waveform: 'sine', noise: 0.18 },
    ];
    this.beds = recipes.map((recipe, i) => {
      const source = ctx.createBufferSource(),
        gain = ctx.createGain();
      source.buffer = this.buffer(`bed-${i}`, recipe, true)!;
      source.loop = true;
      gain.gain.value = 0;
      source.connect(gain);
      gain.connect(this.mix.get(i === 4 ? 'ambient' : 'music')!);
      source.start();
      return { source, gain };
    });
    this.setMusic(this.music);
    this.ramp(this.beds[4]!.gain.gain, 1, 1.5);
  }
  setMusic(state: MusicState): void {
    this.music = state;
    if (!this.beds.length || this.appliedMusic === state) return;
    this.appliedMusic = state;
    const index = ['calm', 'tension', 'danger', 'extraction'].indexOf(state);
    this.beds.slice(0, 4).forEach((bed, i) => this.ramp(bed.gain.gain, i === index ? 1 : 0, 1.2));
  }
  update(): void {
    if (this.context && this.ducked && this.context.currentTime > this.duckUntil) this.unduck();
  }
  fadeOut(seconds = 0.35): void {
    if (this.master) this.ramp(this.master.gain, 0, Math.max(0.02, seconds));
  }
  private unduck(): void {
    this.ducked = false;
    for (const gain of this.mix.values()) if (gain.gain.value !== 1) this.ramp(gain.gain, 1, 0.3);
  }
  setScenePaused(value: boolean): void {
    if (this.scenePaused === value) return;
    this.scenePaused = value;
    if (value) {
      this.resumeAfterScene = this.running || this.wantedRunning;
      this.pause();
    } else if (this.resumeAfterScene) {
      this.resumeAfterScene = false;
      void this.unlock();
    }
  }
  /** Explicit mute also cancels a resume queued before the scene was suspended. */
  mute(): void {
    this.resumeAfterScene = false;
    this.pause();
  }
  pause(): void {
    this.wantedRunning = false;
    this.epoch++;
    for (const voice of this.pool) this.release(voice);
    for (const bed of this.beds) {
      bed.source.stop();
      bed.source.disconnect();
      bed.source.buffer = null;
      bed.gain.disconnect();
    }
    this.beds = [];
    this.appliedMusic = undefined;
    this.ducked = false;
    this.signals = [];
    this.duckUntil = 0;
    for (const gain of this.mix.values()) {
      gain.gain.cancelScheduledValues(this.context!.currentTime);
      gain.gain.value = 1;
    }
    if (this.context?.state === 'running') void this.context.suspend().catch(() => undefined);
    notify();
  }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.pause();
    for (const v of this.pool) {
      v.gain.disconnect();
      v.filter.disconnect();
      v.panner.disconnect();
    }
    this.pool.length = 0;
    this.buffers.clear();
    this.bytes = 0;
    for (const node of [...this.buses.values(), ...this.mix.values()]) node.disconnect();
    this.buses.clear();
    this.mix.clear();
    this.master?.disconnect();
    this.compressor?.disconnect();
    this.master = undefined;
    this.compressor = undefined;
    const context = this.context;
    this.context = undefined;
    if (context && context.state !== 'closed') void context.close().catch(() => undefined);
    this.occlusionQuery = undefined;
    managers.splice(managers.indexOf(this), 1);
    notify();
  }
}
