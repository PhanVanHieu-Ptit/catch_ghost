/** Presentation budgets only; never changes simulation, evidence or interaction timing. */
export const qualityPresets = {
  low: {
    dpr: 1,
    shadows: false,
    shadowMap: 512,
    bloom: false,
    particles: 24,
    lights: 1,
    contactShadows: false,
    lod: 0.65,
  },
  medium: {
    dpr: 1.25,
    shadows: true,
    shadowMap: 1024,
    bloom: false,
    particles: 64,
    lights: 2,
    contactShadows: true,
    lod: 1,
  },
  high: {
    dpr: 1.5,
    shadows: true,
    shadowMap: 2048,
    bloom: true,
    particles: 128,
    lights: 3,
    contactShadows: true,
    lod: 1.35,
  },
  ultra: {
    dpr: 2,
    shadows: true,
    shadowMap: 4096,
    bloom: true,
    particles: 192,
    lights: 3,
    contactShadows: true,
    lod: 1.65,
  },
} as const;
export type VisualQuality = keyof typeof qualityPresets;
export const qualityLevels = ['low', 'medium', 'high', 'ultra'] as const;
export function parseVisualQuality(value: unknown): VisualQuality {
  return qualityLevels.includes(value as VisualQuality) ? (value as VisualQuality) : 'medium';
}
export interface VisualPreferences {
  adaptiveResolution: boolean;
  quality: VisualQuality;
  reducedMotion: boolean;
  reducedFlashes: boolean;
  cameraShake: boolean;
}
export const visualDefaults: VisualPreferences = {
  quality: 'medium',
  adaptiveResolution: false,
  reducedMotion: false,
  reducedFlashes: true,
  cameraShake: false,
};
export function resolveVisuals(preferences: VisualPreferences, systemReduced = false) {
  return {
    ...preferences,
    budget: qualityPresets[preferences.quality],
    reducedMotion: preferences.reducedMotion || systemReduced,
    cameraShake: preferences.cameraShake && !preferences.reducedMotion && !systemReduced,
  };
}
export const palette = {
  night: '#101d2b',
  wall: '#507271',
  ink: '#203343',
  paper: '#edf0df',
  brass: '#dab06a',
  resonance: '#bba5ec',
  stable: '#85c9b6',
  danger: '#ef957a',
} as const;
/** Presentation colors only. Slot, weight and noise rules live in the Lite content config. */
export const fieldKitColors = { carrier: '#c99343', quiet: '#4c8582' } as const;
/** Frame-rate independent, bounded response for doors, gaze and presentation poses. */
export function approach(current: number, target: number, dt: number, response = 10): number {
  return current + (target - current) * (1 - Math.exp(-response * Math.max(0, Math.min(dt, 0.1))));
}

/** Wrapped yaw uses the shortest arc, avoiding a full spin across ±π. */
export function approachAngle(current: number, target: number, dt: number): number {
  const arc = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return approach(current, current + arc, dt, 16);
}
/** One locomotion cycle contains two footfalls. Derive phase from distance to avoid sliding under load. */
export function locomotionDelta(distance: number, stride: number, running: boolean): number {
  return (Math.max(0, distance) / Math.max(0.01, stride * 2)) * (running ? 0.48 : 0.8);
}
