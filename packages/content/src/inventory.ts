import { z } from 'zod';
import { equipmentSlots, type InventoryCatalog } from '@da-hanh/shared';
import defaults from './inventory.default.json' with { type: 'json' };
const nonnegative = z.number().finite().nonnegative();
const positiveInt = z.number().int().positive().max(1000000);
const localized = z.strictObject({ vi: z.string().min(1), en: z.string().min(1) });
export const inventoryCatalogSchema = z
  .strictObject({
    version: z.string().min(1),
    backpackSlots: positiveInt.max(64),
    quickSlots: positiveInt.max(10),
    maxWeightGrams: positiveInt,
    reach: z.number().positive().max(5),
    rechargeRate: z.number().positive().max(100),
    cellCharge: z.number().positive().max(100),
    items: z
      .array(
        z.strictObject({
          id: z.string().regex(/^[a-z][a-z0-9-]+$/),
          name: localized,
          description: localized,
          slot: z.enum(equipmentSlots).nullable(),
          effect: z.enum([
            'light',
            'scan',
            'image',
            'bearing',
            'sound',
            'anchor',
            'drone',
            'bag',
            'cell',
          ]),
          stackLimit: positiveInt.max(100),
          weightGrams: positiveInt,
          durabilityMax: nonnegative,
          batteryMax: nonnegative,
          energyMax: nonnegative,
          batteryCost: nonnegative,
          energyCost: nonnegative,
          batteryDrain: nonnegative,
          energyDrain: nonnegative,
          wear: nonnegative,
          cooldown: nonnegative,
          capacityBonus: z.number().int().min(0).max(32),
        }),
      )
      .min(1)
      .max(100),
    starter: z
      .array(z.strictObject({ definitionId: z.string(), quantity: positiveInt }))
      .min(1)
      .max(32),
  })
  .superRefine((c, ctx) => {
    const ids = new Set(c.items.map((i) => i.id));
    if (
      ids.size !== c.items.length ||
      c.starter.some(
        (s) =>
          !ids.has(s.definitionId) ||
          s.quantity > (c.items.find((i) => i.id === s.definitionId)?.stackLimit ?? 0),
      )
    )
      ctx.addIssue({ code: 'custom', message: 'Duplicate item ID or missing starter definition' });
    const starterDefinitions = c.starter.map((s) => ({
      ...s,
      definition: c.items.find((d) => d.id === s.definitionId),
    }));
    const bags = starterDefinitions.filter((s) => s.definition?.slot === 'bag');
    const capacity = c.backpackSlots + (bags[0]?.definition?.capacityBonus ?? 0);
    if (
      bags.length > 1 ||
      starterDefinitions.filter((s) => s.definition?.slot !== 'bag').length > capacity ||
      starterDefinitions.reduce(
        (mass, s) => mass + (s.definition?.weightGrams ?? 0) * s.quantity,
        0,
      ) > c.maxWeightGrams
    )
      ctx.addIssue({ code: 'custom', message: 'Starter kit exceeds weight or capacity' });
    for (const d of c.items) {
      if (
        d.batteryCost > d.batteryMax ||
        d.energyCost > d.energyMax ||
        (d.batteryDrain > 0 && d.batteryMax === 0) ||
        (d.energyDrain > 0 && d.energyMax === 0) ||
        (d.capacityBonus > 0 && d.slot !== 'bag') ||
        (d.stackLimit > 1 &&
          (d.batteryMax > 0 || d.energyMax > 0 || d.durabilityMax > 0 || d.slot !== null))
      )
        ctx.addIssue({ code: 'custom', message: `Inconsistent item resources: ${d.id}` });
    }
  });
function freeze<T>(value: T): Readonly<T> {
  if (value && typeof value === 'object') {
    Object.freeze(value);
    for (const child of Object.values(value)) freeze(child);
  }
  return value;
}
export const inventoryCatalog: InventoryCatalog = freeze(inventoryCatalogSchema.parse(defaults));
