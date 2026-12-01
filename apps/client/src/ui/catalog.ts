import type { IconName } from '@da-hanh/ui';
import type { MessageKey } from '@/i18n';
/** Presentation metadata only; no tuning or gameplay stats. IDs align with proposed design catalog. */
export const professions: readonly { id: string; name: MessageKey; description: MessageKey }[] = [
  { id: 'dieu_tra_vien', name: 'investigator', description: 'investigatorDesc' },
  { id: 'ky_thuat_vien', name: 'technician', description: 'technicianDesc' },
  { id: 'van_tai_vien', name: 'carrier', description: 'carrierDesc' },
  { id: 'ho_ly_linh_the', name: 'caretaker', description: 'caretakerDesc' },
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
