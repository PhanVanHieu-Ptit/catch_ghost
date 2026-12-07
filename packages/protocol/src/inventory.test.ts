import { expect, it } from 'vitest';
import { inventoryCommandSchema } from './inventory.js';
const valid = {
  sessionId: 'workbench',
  sequence: 1,
  expectedRevision: 0,
  action: { type: 'move', itemId: 'item-1', quantity: 1, to: { kind: 'world' } },
};
it('accepts intents and rejects forged authority, positions, non-finite quantity and invalid revisions', () => {
  expect(inventoryCommandSchema.safeParse(valid).success).toBe(true);
  for (const command of [
    { ...valid, actorId: 'someone-else' },
    { ...valid, items: [] },
    { ...valid, expectedRevision: -1 },
    { ...valid, action: { ...valid.action, quantity: Infinity } },
    {
      ...valid,
      action: { ...valid.action, to: { kind: 'world', position: { x: 0, y: 0, z: 0 } } },
    },
  ])
    expect(inventoryCommandSchema.safeParse(command).success).toBe(false);
});
