import type { IconName } from '@da-hanh/ui';
import type { MessageKey } from '@/i18n';
/** Presentation metadata only; no tuning or gameplay stats. IDs align with runtime character catalog. */
export const professions: readonly { id: string; name: MessageKey; description: MessageKey }[] = [
  { id: 'scout', name: 'investigator', description: 'investigatorDesc' },
  { id: 'technician', name: 'technician', description: 'technicianDesc' },
  { id: 'carrier', name: 'carrier', description: 'carrierDesc' },
  { id: 'researcher', name: 'caretaker', description: 'caretakerDesc' },
];
export const equipment: readonly {
  id: string;
  name: MessageKey;
  description: MessageKey;
  icon: IconName;
}[] = [
  { id: 'scanner', name: 'scanner', description: 'scannerDesc', icon: 'signal' },
  { id: 'emitter', name: 'emitter', description: 'emitterDesc', icon: 'bolt' },
  { id: 'flashlight', name: 'flashlight', description: 'flashlightDesc', icon: 'eye' },
  { id: 'anchor', name: 'anchor', description: 'anchorDesc', icon: 'station' },
  { id: 'capsule', name: 'capsule', description: 'capsuleDesc', icon: 'bag' },
];
export const sampleHud = { health: 82, battery: 68, anomaly: 28, time: '12:48' } as const;
