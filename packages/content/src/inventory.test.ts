import { expect, it } from 'vitest';
import { inventoryCatalog, inventoryCatalogSchema } from './inventory.js';
it('loads the requested eight devices and a stackable spare cell, with valid starter capacities', () => {
  expect(inventoryCatalog.items.filter((i) => i.slot !== null)).toHaveLength(8);
  expect(
    inventoryCatalog.starter.reduce(
      (n, s) =>
        n + inventoryCatalog.items.find((i) => i.id === s.definitionId)!.weightGrams * s.quantity,
      0,
    ),
  ).toBeLessThanOrEqual(inventoryCatalog.maxWeightGrams);
  expect(
    inventoryCatalog.starter.filter(
      (s) => inventoryCatalog.items.find((i) => i.id === s.definitionId)!.slot !== 'bag',
    ).length,
  ).toBeLessThanOrEqual(inventoryCatalog.backpackSlots);
  expect(Object.isFrozen(inventoryCatalog.items[0]?.name)).toBe(true);
});
it('rejects duplicated definitions, resource costs above max, stackable powered tools and invalid kits', () => {
  const data = () => JSON.parse(JSON.stringify(inventoryCatalog)) as typeof inventoryCatalog;
  const duplicate = data();
  duplicate.items = [...duplicate.items, duplicate.items[0]!];
  expect(inventoryCatalogSchema.safeParse(duplicate).success).toBe(false);
  const resource = data();
  resource.items[0]!.batteryCost = 101;
  expect(inventoryCatalogSchema.safeParse(resource).success).toBe(false);
  const stack = data();
  stack.items[0]!.stackLimit = 2;
  expect(inventoryCatalogSchema.safeParse(stack).success).toBe(false);
  const capacity = data();
  capacity.backpackSlots = 1;
  expect(inventoryCatalogSchema.safeParse(capacity).success).toBe(false);
  const weight = data();
  weight.maxWeightGrams = 1;
  expect(inventoryCatalogSchema.safeParse(weight).success).toBe(false);
  const starter = data();
  starter.starter = [{ definitionId: 'missing', quantity: 1 }];
  expect(inventoryCatalogSchema.safeParse(starter).success).toBe(false);
});
