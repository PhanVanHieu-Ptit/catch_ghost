import { z } from 'zod';
export const cooperativeTuningSchema = z.strictObject({
  doorLeaseSeconds: z.number().min(2).max(10),
  doorReopenGrace: z.number().min(1).max(5),
  launchRetrySeconds: z.number().min(1).max(10),
  signalCooldown: z.number().min(0.5).max(10),
  signalSeconds: z.number().min(2).max(20),
  maxSignals: z.number().int().min(4).max(64),
  afkSeconds: z.number().min(10).max(300),
  abilityCooldown: z.number().min(10).max(120),
  abilitySeconds: z.number().min(1).max(15),
  batteryTransfer: z.number().min(1).max(25),
  supportBonus: z.number().positive().max(0.2),
  surpriseSeconds: z.number().min(2).max(10),
  surpriseInterval: z.number().min(12).max(120),
  wanderingRadius: z.number().min(0).max(1),
  wanderingSpeed: z.number().min(0).max(2),
  soloCarryMultiplier: z.number().min(0.5).max(1),
});
