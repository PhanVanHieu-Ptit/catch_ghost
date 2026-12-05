import type { PrototypeEvent } from '@da-hanh/game-core';
import type { ArtifactDefinition } from '@da-hanh/shared';

/** Original procedural cues, activated only after a user gesture; captions remain independent. */
export class AudioManager {
  private context: AudioContext | undefined;
  private gain: GainNode | undefined;
  private readonly voices = new Map<OscillatorNode, GainNode>();
  volume = 0.25;
  setVolume(value: number): void {
    this.volume = Math.min(1, Math.max(0, value));
    if (this.gain) this.gain.gain.value = this.volume;
  }
  async unlock(): Promise<boolean> {
    try {
      this.context ??= new AudioContext();
      if (!this.gain) {
        this.gain = this.context.createGain();
        this.gain.connect(this.context.destination);
      }
      await this.context.resume();
      return this.context.state === 'running';
    } catch {
      return false;
    }
  }
  cue(event: PrototypeEvent): void {
    this.tone({
      frequency: {
        door: 160,
        pickup: 620,
        blocked: 110,
        finish: 880,
        footstep: 75,
        drop: 190,
        place: 250,
        inspect: 420,
        use: 540,
        recovery: 300,
        damage: 120,
      }[event],
      duration: event === 'footstep' ? 0.09 : 0.3,
      gain: event === 'footstep' ? 0.1 : 0.2,
      waveform: 'sine',
    });
  }
  artifact(audio: ArtifactDefinition['audio']): void {
    this.tone(audio);
  }
  private tone(
    audio: Pick<ArtifactDefinition['audio'], 'frequency' | 'duration' | 'gain' | 'waveform'>,
  ): void {
    const ctx = this.context;
    if (!ctx || !this.gain || ctx.state !== 'running') return;
    const oscillator = ctx.createOscillator();
    const envelope = ctx.createGain();
    this.gain.gain.value = this.volume;
    oscillator.type = audio.waveform;
    oscillator.frequency.value = audio.frequency;
    envelope.gain.setValueAtTime(0, ctx.currentTime);
    envelope.gain.linearRampToValueAtTime(audio.gain, ctx.currentTime + 0.015);
    const duration = audio.duration;
    envelope.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    oscillator.connect(envelope);
    envelope.connect(this.gain);
    this.voices.set(oscillator, envelope);
    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.disconnect();
      this.voices.delete(oscillator);
    };
    oscillator.start();
    oscillator.stop(ctx.currentTime + duration + 0.02);
  }
  pause(): void {
    for (const [voice, envelope] of this.voices) {
      voice.onended = null;
      voice.stop();
      voice.disconnect();
      envelope.disconnect();
    }
    this.voices.clear();
    void this.context?.suspend().catch(() => undefined);
  }
  dispose(): void {
    this.pause();
    this.gain?.disconnect();
    void this.context?.close().catch(() => undefined);
    this.context = undefined;
    this.gain = undefined;
  }
}
