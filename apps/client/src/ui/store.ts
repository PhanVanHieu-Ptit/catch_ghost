import { create } from 'zustand';
import type { Locale } from '@da-hanh/shared';

export type ConnectionStatus = 'idle' | 'checking' | 'online' | 'offline';
interface UiState {
  locale: Locale;
  connection: ConnectionStatus;
  setLocale(locale: Locale): void;
  setConnection(connection: ConnectionStatus): void;
}

/** UI receives discrete events. Never publish simulation positions here per frame. */
export const useUiStore = create<UiState>((set) => ({
  locale: 'vi',
  connection: 'idle',
  setLocale: (locale) => set({ locale }),
  setConnection: (connection) => set({ connection }),
}));
