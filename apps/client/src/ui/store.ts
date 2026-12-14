import { audioDefaults, parseAudioVolumes, type AudioVolumes } from '../audio/config.js';
import { visualDefaults, type VisualPreferences } from '../config/visual.js';
import { create } from 'zustand';
import type { Locale } from '@da-hanh/shared';
export type ConnectionStatus = 'idle' | 'checking' | 'online' | 'offline';
export type Screen =
  | 'main'
  | 'characters'
  | 'lobby'
  | 'missions'
  | 'settings'
  | 'inventory'
  | 'hud'
  | 'results'
  | 'loading';
export interface Preferences extends VisualPreferences {
  audioVolumes: AudioVolumes;
  locale: Locale;
  reducedMotion: boolean;
  highContrast: boolean;
  captions: boolean;
  uiScale: number;
}
export const defaultPreferences: Preferences = {
  ...visualDefaults,
  audioVolumes: { ...audioDefaults },
  locale: 'vi',
  reducedMotion: false,
  highContrast: false,
  captions: true,
  uiScale: 1,
};
export function parsePreferences(value: unknown): Preferences {
  if (!value || typeof value !== 'object') return { ...defaultPreferences };
  const data = value as Record<string, unknown>;
  return {
    audioVolumes: parseAudioVolumes(data.audioVolumes),
    quality: data.quality === 'low' || data.quality === 'high' ? data.quality : 'medium',
    reducedFlashes: data.reducedFlashes !== false,
    cameraShake: data.cameraShake === true,
    locale: data.locale === 'en' ? 'en' : 'vi',
    reducedMotion: data.reducedMotion === true,
    highContrast: data.highContrast === true,
    captions: data.captions !== false,
    uiScale:
      typeof data.uiScale === 'number' && Number.isFinite(data.uiScale)
        ? Math.min(1.5, Math.max(0.8, data.uiScale))
        : 1,
  };
}
const storageKey = 'dh.interface.preferences.v1';
function readPreferences(): Preferences {
  try {
    return parsePreferences(JSON.parse(localStorage.getItem(storageKey) ?? 'null'));
  } catch {
    return { ...defaultPreferences };
  }
}
interface UiState extends Preferences {
  screen: Screen;
  previousScreen: Screen;
  connection: ConnectionStatus;
  character: number;
  mission: 'recovery' | 'orientation';
  ready: boolean;
  equipment: number;
  storageFailed: boolean;
  navigate(screen: Screen): void;
  back(): void;
  setLocale(locale: Locale): void;
  setPreferences(patch: Partial<Preferences>): void;
  resetPreferences(): void;
  setConnection(connection: ConnectionStatus): void;
  selectCharacter(character: number): void;
  selectMission(mission: 'recovery' | 'orientation'): void;
  setReady(ready: boolean): void;
  selectEquipment(equipment: number): void;
}
/** UI snapshots and preferences only. No simulation or authoritative mission state. */
export const useUiStore = create<UiState>((set, get) => ({
  ...readPreferences(),
  screen: 'main',
  previousScreen: 'main',
  connection: 'idle',
  character: 0,
  mission: 'recovery',
  ready: false,
  equipment: 0,
  storageFailed: false,
  navigate: (screen) => {
    if (screen !== get().screen) set({ screen, previousScreen: get().screen });
  },
  back: () => {
    const { screen, previousScreen } = get();
    set({
      screen: screen === 'settings' || screen === 'inventory' ? previousScreen : 'main',
      previousScreen: 'main',
    });
  },
  setLocale: (locale) => get().setPreferences({ locale }),
  setPreferences: (patch) => {
    const next = parsePreferences({ ...get(), ...patch });
    let storageFailed = false;
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      storageFailed = true;
    }
    set({ ...next, storageFailed });
  },
  resetPreferences: () => get().setPreferences(defaultPreferences),
  setConnection: (connection) => set({ connection }),
  selectCharacter: (character) => set({ character, ready: false }),
  selectMission: (mission) => set({ mission, ready: false }),
  setReady: (ready) => set({ ready }),
  selectEquipment: (equipment) => set({ equipment }),
}));
