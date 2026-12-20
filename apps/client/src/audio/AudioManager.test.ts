import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AudioManager,
  activeAudio,
  configureAudio,
  setAudioEnabled,
  audioEnabled,
  resumeAudio,
} from '../rendering/AudioManager.js';
import { audioDefaults, audioLimits, parseAudioVolumes, soundRecipes } from './config.js';

class Param {
  value = 0;
  calls: { value: number; time: number }[] = [];
  setValueAtTime(value: number, time: number) {
    this.value = value;
    this.calls.push({ value, time });
  }
  linearRampToValueAtTime(value: number, time: number) {
    this.setValueAtTime(value, time);
  }
  setTargetAtTime(value: number, time: number) {
    this.setValueAtTime(value, time);
  }
  cancelScheduledValues() {}
  cancelAndHoldAtTime() {}
}
class Node {
  gain = new Param();
  frequency = new Param();
  threshold = new Param();
  knee = new Param();
  ratio = new Param();
  attack = new Param();
  release = new Param();
  positionX = new Param();
  positionY = new Param();
  positionZ = new Param();
  forwardX = new Param();
  forwardY = new Param();
  forwardZ = new Param();
  upX = new Param();
  upY = new Param();
  upZ = new Param();
  connections: Node[] = [];
  connect(node: Node) {
    this.connections.push(node);
  }
  disconnect() {
    this.connections = [];
  }
}
class Source extends Node {
  buffer: AudioBuffer | null = null;
  loop = false;
  onended: (() => void) | null = null;
  started = false;
  stopped = false;
  start() {
    this.started = true;
  }
  stop() {
    this.stopped = true;
  }
}
class Context {
  state = 'suspended';
  currentTime = 0;
  listener = new Node();
  destination = new Node();
  nodes: Node[] = [];
  sources: Source[] = [];
  filters: Node[] = [];
  panners: Node[] = [];
  make() {
    const node = new Node();
    this.nodes.push(node);
    return node;
  }
  createGain() {
    return this.make();
  }
  createDynamicsCompressor() {
    return this.make();
  }
  createBiquadFilter() {
    const node = this.make();
    this.filters.push(node);
    return node;
  }
  createPanner() {
    const node = this.make();
    this.panners.push(node);
    return node;
  }
  createBufferSource() {
    const source = new Source();
    this.sources.push(source);
    return source;
  }
  createBuffer(_channels: number, frames: number, sampleRate: number) {
    const data = new Float32Array(frames);
    return { getChannelData: () => data, length: frames, sampleRate } as unknown as AudioBuffer;
  }
  async resume() {
    this.state = 'running';
  }
  async suspend() {
    this.state = 'suspended';
  }
  async close() {
    this.state = 'closed';
  }
}
const allocated: AudioManager[] = [];
function fixture() {
  const ctx = new Context(),
    factory = vi.fn(() => ctx as unknown as AudioContext);
  const audio = new AudioManager(factory);
  allocated.push(audio);
  return { audio, ctx, factory };
}
afterEach(() => {
  for (const audio of allocated.splice(0)) audio.dispose();
  configureAudio(audioDefaults);
  void setAudioEnabled(false);
});

describe('scene audio graph and lifecycle', () => {
  it('shares mute intent across menu, scene suspension and replay without gesture re-enabling audio', async () => {
    const menu = fixture();
    await setAudioEnabled(true, menu.audio);
    const scene = fixture();
    resumeAudio(scene.audio);
    await Promise.resolve();
    expect(scene.audio.running).toBe(true);
    scene.audio.setScenePaused(true);
    await setAudioEnabled(false, scene.audio);
    scene.audio.setScenePaused(false);
    await Promise.resolve();
    expect(audioEnabled()).toBe(false);
    resumeAudio(scene.audio);
    scene.audio.setScenePaused(true);
    scene.audio.setScenePaused(false);
    await Promise.resolve();
    expect(scene.audio.running).toBe(false);
    expect(menu.audio.running).toBe(false);
    scene.audio.dispose();
    const replay = fixture();
    resumeAudio(replay.audio);
    expect(replay.factory).not.toHaveBeenCalled();
    await setAudioEnabled(true, replay.audio);
    expect(replay.audio.running).toBe(true);
  });
  it('keeps gameplay indicators available without allocating audio before opt-in', () => {
    const { audio, factory } = fixture();
    audio.play('windup', { position: { x: -3, y: 1, z: 0 } });
    expect(factory).not.toHaveBeenCalled();
    expect(audio.getSignals()).toMatchObject([{ key: 'windup', direction: 'left' }]);
    expect(audio.diagnostics.bufferBytes).toBe(0);
    audio.play('alert', { position: { x: 90, y: 1, z: 0 } });
    expect(audio.getSignals()).toHaveLength(1);
  });
  it('applies persisted master and independent buses on the first unlock', async () => {
    configureAudio({ ...audioDefaults, master: 0, music: 0.2, sfx: 0.7 });
    const { audio, ctx } = fixture();
    await audio.unlock();
    expect(ctx.nodes[0]!.gain.value).toBe(0);
    expect(ctx.nodes[2]!.gain.value).toBe(0.2);
    audio.setVolumes({ ...audioDefaults, master: 0.6 });
    expect(ctx.nodes[0]!.gain.calls.at(-1)).toEqual({ value: 0.6, time: 0.04 });
    expect(parseAudioVolumes({ master: NaN, sfx: 9, music: -1 })).toMatchObject({
      master: audioDefaults.master,
      sfx: 1,
      music: 0,
    });
  });
  it('reuses bounded graph slots and PCM, prioritizes warnings under spam and releases ended sources', async () => {
    const { audio, ctx } = fixture();
    await audio.unlock();
    for (let i = 0; i < 600; i++) audio.footstep(i % 2 ? 'metal' : 'concrete');
    expect(audio.diagnostics).toMatchObject({ voices: 24, slots: 24, beds: 5, buffers: 7 });
    expect(ctx.sources.filter((s) => s.started && !s.stopped)).toHaveLength(29);
    const before = ctx.sources.length;
    audio.play('windup');
    expect(ctx.sources.length).toBe(before + 1);
    expect(audio.diagnostics.voices).toBe(24);
    for (let i = 0; i < 24; i++) audio.play('chase');
    const critical = ctx.sources.length;
    audio.play('ui');
    expect(ctx.sources.length).toBe(critical);
    for (const source of ctx.sources) source.onended?.();
    expect(audio.diagnostics.voices).toBe(0);
    audio.play('ui');
    expect(audio.diagnostics.slots).toBe(24);
    expect(audio.diagnostics.bufferBytes).toBeLessThanOrEqual(audioLimits.bufferBytes);
  });
  it('keeps all live PCM inside the memory budget even with many distinct artifact recipes', async () => {
    const { audio, ctx } = fixture();
    await audio.unlock();
    for (let i = 0; i < 80; i++)
      audio.play('artifact', {
        recipe: { frequency: 100 + i, duration: 2, gain: 0.1, waveform: 'sine' },
      });
    const activeBuffers = new Set(
      ctx.sources
        .filter((s) => !s.stopped)
        .map((s) => s.buffer)
        .filter((b): b is AudioBuffer => b !== null),
    );
    const activeBytes = [...activeBuffers].reduce((sum, b) => sum + b.length * 4, 0);
    expect(activeBytes).toBeLessThanOrEqual(audioLimits.bufferBytes);
    expect(activeBytes).toBeLessThanOrEqual(audio.diagnostics.bufferBytes);
    const beforeWarning = ctx.sources.length;
    audio.play('windup');
    expect(ctx.sources.length).toBe(beforeWarning + 1);
    expect(ctx.sources.at(-1)?.buffer).not.toBeNull();
    expect(audio.getSignals().some((s) => s.key === 'windup')).toBe(true);
    const before = ctx.sources.length;
    audio.play('artifact', {
      recipe: { frequency: 100, duration: 500, gain: 0.1, waveform: 'sine' },
    });
    expect(ctx.sources.length).toBe(before);
    audio.dispose();
    expect(audio.diagnostics.bufferBytes).toBe(0);
  });
  it('uses real source positions, distance attenuation and updated wall occlusion', async () => {
    const { audio, ctx } = fixture();
    await audio.unlock();
    audio.setOcclusionQuery(() => true);
    audio.play('door', { position: { x: 3, y: 1, z: -2 } });
    expect(ctx.panners[0]!.positionX.value).toBe(3);
    expect(ctx.filters[0]!.frequency.value).toBe(850);
    audio.setOcclusionQuery(() => false);
    audio.setListener({ x: 1, y: 1, z: 1 }, Math.PI / 2);
    expect(ctx.listener.forwardX.value).toBeCloseTo(-1);
    expect(ctx.filters[0]!.frequency.value).toBe(18000);
    const count = ctx.sources.length;
    audio.play('door', { position: { x: 50, y: 1, z: 0 } });
    expect(ctx.sources.length).toBe(count);
  });
  it('crossfades music and ducks decorative beds, then restores the mix', async () => {
    const { audio, ctx } = fixture();
    await audio.unlock();
    const musicGains = ctx.sources.slice(0, 4).map((s) => s.connections[0]!);
    audio.setMusic('danger');
    expect(musicGains.map((g) => g.gain.value)).toEqual([0, 0, 1, 0]);
    const fades = musicGains[2]!.gain.calls.length;
    audio.setMusic('danger');
    expect(musicGains[2]!.gain.calls).toHaveLength(fades);
    expect(musicGains[2]!.gain.calls.at(-1)?.time).toBe(1.2);
    const musicMix = musicGains[0]!.connections[0]!;
    audio.play('windup');
    expect(musicMix.gain.value).toBe(0.3);
    ctx.currentTime = 2;
    audio.update();
    expect(musicMix.gain.value).toBe(1);
    audio.fadeOut(0.5);
    expect(ctx.nodes[0]!.gain.calls.at(-1)).toEqual({ value: 0, time: 2.5 });
  });
  it('handles resume rejection and a late resume after pause without starting beds', async () => {
    const { audio, ctx } = fixture();
    vi.spyOn(ctx, 'resume').mockRejectedValueOnce(new Error('NotAllowedError'));
    expect(await audio.unlock()).toBe(false);
    let resolve!: () => void;
    vi.spyOn(ctx, 'resume').mockImplementation(
      () =>
        new Promise<void>((done) => {
          resolve = () => {
            ctx.state = 'running';
            done();
          };
        }),
    );
    const pending = audio.unlock();
    audio.pause();
    resolve();
    expect(await pending).toBe(false);
    expect(ctx.state).toBe('suspended');
    expect(audio.diagnostics.beds).toBe(0);
  });
  it('blocks scene pause unlock, closes every context and clears resources over repeated transitions', async () => {
    for (let i = 0; i < 15; i++) {
      const { audio, ctx } = fixture();
      audio.setScenePaused(true);
      expect(await audio.unlock()).toBe(false);
      audio.setScenePaused(false);
      await audio.unlock();
      for (const id of Object.keys(soundRecipes) as (keyof typeof soundRecipes)[]) audio.play(id);
      audio.pause();
      expect(audio.diagnostics).toMatchObject({ voices: 0, beds: 0 });
      audio.dispose();
      audio.dispose();
      expect(audio.diagnostics).toMatchObject({
        slots: 0,
        buffers: 0,
        bufferBytes: 0,
        disposed: true,
      });
      expect(ctx.state).toBe('closed');
      expect(ctx.nodes.every((n) => n.connections.length === 0)).toBe(true);
      expect(ctx.sources.every((s) => s.buffer === null && s.connections.length === 0)).toBe(true);
      expect(await audio.unlock()).toBe(false);
    }
    expect(activeAudio()).toBeUndefined();
  });
});
