export const audioBuses = ['master', 'music', 'sfx', 'ambient', 'voice'] as const;
export type AudioBus = (typeof audioBuses)[number];
export type AudioVolumes = Record<AudioBus, number>;
export const audioDefaults: AudioVolumes = {
  master: 0.4,
  music: 0.45,
  sfx: 0.8,
  ambient: 0.55,
  voice: 0.8,
};
export const audioLimits = {
  voices: 24,
  bufferBytes: 4 * 1024 * 1024,
  range: 22,
  captions: 4,
} as const;
export function parseAudioVolumes(value: unknown): AudioVolumes {
  const data = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  return Object.fromEntries(
    audioBuses.map((bus) => [
      bus,
      typeof data[bus] === 'number' && Number.isFinite(data[bus])
        ? Math.max(0, Math.min(1, data[bus]))
        : audioDefaults[bus],
    ]),
  ) as AudioVolumes;
}
export interface SoundRecipe {
  frequency: number;
  duration: number;
  gain: number;
  waveform: OscillatorType;
  notes?: readonly number[];
  noise?: number;
  endFrequency?: number;
  pulses?: number;
}
export const soundRecipes = {
  concrete: { frequency: 90, duration: 0.13, gain: 0.16, waveform: 'sine', noise: 0.6 },
  metal: {
    frequency: 420,
    endFrequency: 140,
    duration: 0.22,
    gain: 0.13,
    waveform: 'triangle',
    noise: 0.25,
  },
  wood: {
    frequency: 170,
    endFrequency: 80,
    duration: 0.16,
    gain: 0.16,
    waveform: 'triangle',
    noise: 0.4,
  },
  water: {
    frequency: 220,
    endFrequency: 520,
    duration: 0.24,
    gain: 0.12,
    waveform: 'sine',
    noise: 0.85,
  },
  door: {
    frequency: 130,
    endFrequency: 68,
    duration: 0.65,
    gain: 0.2,
    waveform: 'triangle',
    noise: 0.3,
  },
  artifact: {
    frequency: 610,
    endFrequency: 390,
    duration: 0.6,
    gain: 0.16,
    waveform: 'sine',
    pulses: 3,
  },
  equipment: {
    frequency: 430,
    endFrequency: 690,
    duration: 0.24,
    gain: 0.14,
    waveform: 'sine',
    pulses: 2,
  },
  alert: {
    frequency: 330,
    endFrequency: 240,
    duration: 0.65,
    gain: 0.18,
    waveform: 'triangle',
    pulses: 2,
  },
  chase: {
    frequency: 200,
    endFrequency: 310,
    duration: 0.65,
    gain: 0.18,
    waveform: 'triangle',
    pulses: 3,
  },
  windup: {
    frequency: 150,
    endFrequency: 600,
    duration: 0.5,
    gain: 0.22,
    waveform: 'triangle',
    pulses: 4,
  },
  capture: {
    frequency: 520,
    endFrequency: 1040,
    duration: 0.75,
    gain: 0.17,
    waveform: 'sine',
    pulses: 3,
  },
  blocked: { frequency: 130, endFrequency: 90, duration: 0.25, gain: 0.16, waveform: 'triangle' },
  ui: { frequency: 720, endFrequency: 540, duration: 0.07, gain: 0.08, waveform: 'sine' },
  extraction: {
    frequency: 440,
    endFrequency: 880,
    duration: 0.8,
    gain: 0.18,
    waveform: 'sine',
    pulses: 3,
  },
  countdown: { frequency: 880, duration: 0.16, gain: 0.18, waveform: 'sine' },
} satisfies Record<string, SoundRecipe>;
export type SoundId = keyof typeof soundRecipes;
export type FootstepMaterial = 'concrete' | 'metal' | 'wood' | 'water';
export type MusicState = 'calm' | 'tension' | 'danger' | 'extraction';
