import type { SoundId } from './config.js';
export type SignalKey =
  | 'door'
  | 'artifact'
  | 'equipment'
  | 'alert'
  | 'chase'
  | 'windup'
  | 'capture'
  | 'blocked'
  | 'extraction'
  | 'countdown';
export interface AudioSignal {
  id: number;
  key: SignalKey;
  direction: 'left' | 'right' | 'near' | 'behind' | 'ahead';
  expires: number;
}
export const signalForSound: Partial<Record<SoundId, SignalKey>> = {
  door: 'door',
  artifact: 'artifact',
  equipment: 'equipment',
  alert: 'alert',
  chase: 'chase',
  windup: 'windup',
  capture: 'capture',
  blocked: 'blocked',
  extraction: 'extraction',
  countdown: 'countdown',
};
