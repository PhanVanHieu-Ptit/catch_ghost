import { describe, expect, it } from 'vitest';
import type {
  InventoryAction,
  InventoryCatalog,
  InventoryItem,
  ItemDefinition,
} from '@da-hanh/shared';
import { InventorySystem, inventoryCapacity, inventoryWeight } from './inventory.js';
import { InventoryBench } from './inventory-bench.js';
const item = (overrides: Partial<ItemDefinition>): ItemDefinition => ({
  id: 'tool',
  name: { vi: 'Máy', en: 'Tool' },
  description: { vi: 'Mô tả', en: 'Description' },
  slot: 'hand',
  stackLimit: 1,
  weightGrams: 800,
  durabilityMax: 2,
  batteryMax: 10,
  energyMax: 0,
  batteryCost: 2,
  energyCost: 0,
  batteryDrain: 0,
  energyDrain: 0,
  wear: 1,
  cooldown: 3,
  capacityBonus: 0,
  effect: 'scan',
  ...overrides,
});
const catalog: InventoryCatalog = {
  version: 'test',
  backpackSlots: 3,
  quickSlots: 2,
  maxWeightGrams: 5000,
  reach: 2.2,
  rechargeRate: 2,
  cellCharge: 3,
  items: [
    item({}),
    item({
      id: 'cell',
      slot: null,
      effect: 'cell',
      stackLimit: 4,
      weightGrams: 300,
      durabilityMax: 0,
      batteryMax: 0,
      batteryCost: 0,
      wear: 0,
      cooldown: 0,
    }),
    item({
      id: 'bag',
      slot: 'bag',
      effect: 'bag',
      capacityBonus: 2,
      weightGrams: 500,
      batteryMax: 0,
      batteryCost: 0,
      wear: 0,
      cooldown: 0,
    }),
  ],
  starter: [
    { definitionId: 'tool', quantity: 1 },
    { definitionId: 'cell', quantity: 4 },
    { definitionId: 'bag', quantity: 1 },
  ],
};
function setup(config = catalog) {
  const world = new InventoryBench();
  world.join('a');
  world.join('b');
  const system = new InventorySystem('test', config, world);
  system.addActor('a');
  system.addActor('b');
  const sequences = new Map<string, number>();
  const find = (def: string, actorId = 'a') =>
    system
      .snapshot()
      .items.find(
        (i) =>
          i.definitionId === def && i.location.kind !== 'world' && i.location.actorId === actorId,
      )!;
  const send = (action: InventoryAction, actorId = 'a', revision = system.snapshot().revision) => {
    const sequence = (sequences.get(actorId) ?? 0) + 1;
    sequences.set(actorId, sequence);
    return system.command(actorId, {
      sessionId: 'test',
      sequence,
      expectedRevision: revision,
      action,
    });
  };
  const move = (i: InventoryItem, index: number, actorId = 'a', quantity = i.quantity) =>
    send({ type: 'move', itemId: i.id, quantity, to: { kind: 'backpack', actorId, index } });
  const equip = (i: InventoryItem) =>
    send({
      type: 'move',
      itemId: i.id,
      quantity: 1,
      to: { kind: 'equipment', actorId: 'a', slot: 'hand' },
    });
  return { system, world, send, find, move, equip };
}
describe('inventory capacity and weight', () => {
  it('counts every unit, equipped bag and tool exactly once; quick slots add no mass', () => {
    const { system, find, send, equip } = setup();
    expect(inventoryWeight(system.snapshot(), 'a', catalog)).toBe(2500);
    equip(find('tool'));
    send({ type: 'bind', itemId: find('tool').id, index: 0 });
    expect(inventoryWeight(system.snapshot(), 'a', catalog)).toBe(2500);
    expect(inventoryCapacity(system.snapshot(), 'a', catalog)).toBe(5);
  });
  it('rolls back a bag removal while an expanded slot is occupied', () => {
    const { system, find, move } = setup();
    move(find('cell'), 4);
    const before = system.snapshot();
    expect(move(find('bag'), 2).error).toBe('capacity');
    expect(system.snapshot()).toEqual(before);
    move(find('cell'), 1);
    expect(move(find('bag'), 2).ok).toBe(true);
    expect(inventoryCapacity(system.snapshot(), 'a', catalog)).toBe(3);
  });
  it.each([-1, 1.5, 5, Number.NaN])('rejects invalid backpack index %s atomically', (index) => {
    const { system, find, move } = setup();
    const before = system.snapshot();
    expect(move(find('cell'), index).ok).toBe(false);
    expect(system.snapshot()).toEqual(before);
  });
  it('accepts the exact weight limit and rejects one extra unit without losing the source', () => {
    const config = { ...catalog, maxWeightGrams: 2800 };
    const { system, find, move } = setup(config);
    expect(move(find('cell'), 2, 'b', 1).ok).toBe(true);
    expect(inventoryWeight(system.snapshot(), 'b', config)).toBe(2800);
    const before = system.snapshot();
    expect(move(find('cell'), 2, 'b', 1).error).toBe('weight');
    expect(move(find('cell'), 3, 'b', 1).error).toBe('weight');
    expect(system.snapshot()).toEqual(before);
  });
  it('rejects wrong equipment and rolls back both halves of an invalid swap', () => {
    const { system, find, send } = setup();
    const before = system.snapshot();
    expect(
      send({
        type: 'move',
        itemId: find('cell').id,
        quantity: 4,
        to: { kind: 'equipment', actorId: 'a', slot: 'bag' },
      }).ok,
    ).toBe(false);
    expect(system.snapshot()).toEqual(before);
  });
});
describe('stacking', () => {
  it('splits and merges exact quantities while preserving identity and totals', () => {
    const { system, find, move } = setup();
    const original = find('cell');
    expect(move(original, 2, 'a', 2).ok).toBe(true);
    const source = find('cell');
    const split = system
      .snapshot()
      .items.find(
        (i) =>
          i.definitionId === 'cell' &&
          i.id !== original.id &&
          i.location.kind === 'backpack' &&
          i.location.actorId === 'a',
      )!;
    expect(source.quantity).toBe(2);
    expect(split.quantity).toBe(2);
    expect(move(split, 1, 'a', 2).ok).toBe(true);
    expect(find('cell').id).toBe(original.id);
    expect(find('cell').quantity).toBe(4);
    expect(system.snapshot().items.some((i) => i.id === split.id)).toBe(false);
  });
  it.each([0, -1, 1.2, 5, Number.NaN, Infinity])(
    'rejects invalid quantity %s without changing state',
    (quantity) => {
      const { system, find, move } = setup();
      const before = system.snapshot();
      expect(move(find('cell'), 2, 'a', quantity).error).toBe('stack');
      expect(system.snapshot()).toEqual(before);
    },
  );
  it('rejects overflow rather than silently discarding excess', () => {
    const config = {
      ...catalog,
      starter: [...catalog.starter, { definitionId: 'cell', quantity: 1 }],
    };
    const { system, find, move } = setup(config);
    const before = system.snapshot();
    expect(move(find('cell'), 2, 'a', 4).error).toBe('stack');
    expect(system.snapshot()).toEqual(before);
    expect(move(find('cell'), 2, 'a', 3).ok).toBe(true);
    expect(find('cell').quantity).toBe(1);
  });
});
describe('ownership and atomic transfer', () => {
  it('transfers custody with origin, resources and cooldown intact, clearing source references', () => {
    const { system, find, send, equip, move } = setup();
    const id = find('tool').id;
    equip(find('tool'));
    send({ type: 'use', itemId: id });
    send({ type: 'bind', itemId: id, index: 0 });
    expect(move(find('tool'), 2, 'b').ok).toBe(true);
    const transferred = find('tool', 'b');
    expect(transferred).toMatchObject({
      id,
      originAccountId: 'a',
      battery: 8,
      durability: 1,
      readyAt: 3,
    });
    expect(system.snapshot().actors[0]).toMatchObject({
      quickSlots: [null, null],
      selectedItemId: null,
    });
    expect(send({ type: 'use', itemId: id }).error).toBe('ownership');
  });
  it.each(['distance', 'los', 'consent', 'inactive', 'hand'] as const)(
    'validates trusted facts: %s',
    (rule) => {
      const { system, world, find, move, send } = setup();
      if (rule === 'distance') world.actor('b')!.position = { x: 5, y: 0, z: 0 };
      if (rule === 'los') world.lineOfSight = () => false;
      if (rule === 'consent') world.actor('b')!.acceptsTransfers = false;
      if (rule === 'inactive') world.actor('b')!.active = false;
      const before = system.snapshot();
      if (rule === 'hand') {
        const cell = find('cell');
        const command = {
          type: 'move' as const,
          itemId: cell.id,
          quantity: 4,
          to: { kind: 'world' as const },
        };
        // Empty-hand validation applies to ground pickup rather than custody transfer.
        expect(send(command).ok).toBe(true);
        world.actor('a')!.freeHand = false;
        expect(
          system.command('a', {
            sessionId: 'test',
            sequence: 2,
            expectedRevision: system.snapshot().revision,
            action: {
              type: 'move',
              itemId: cell.id,
              quantity: 4,
              to: { kind: 'backpack', actorId: 'a', index: 1 },
            },
          }).error,
        ).toBe('equipment');
      } else {
        expect(move(find('tool'), 2, 'b').ok).toBe(false);
        expect(system.snapshot()).toEqual(before);
      }
    },
  );
  it('does not steal from another actor, including through a swap', () => {
    const { system, find, send, move } = setup();
    const before = system.snapshot();
    expect(
      send({
        type: 'move',
        itemId: find('tool', 'b').id,
        quantity: 1,
        to: { kind: 'backpack', actorId: 'a', index: 2 },
      }).error,
    ).toBe('ownership');
    expect(move(find('tool'), 0, 'b').error).toBe('occupied');
    expect(system.snapshot()).toEqual(before);
  });
  it('serializes competing pickups; stale, replayed and altered commands never duplicate', () => {
    const { system, find, send } = setup();
    const cell = find('cell');
    send({ type: 'move', itemId: cell.id, quantity: 4, to: { kind: 'world' } });
    const revision = system.snapshot().revision;
    const a = {
      sessionId: 'test',
      sequence: 2,
      expectedRevision: revision,
      action: {
        type: 'move' as const,
        itemId: cell.id,
        quantity: 4,
        to: { kind: 'backpack' as const, actorId: 'a', index: 1 },
      },
    };
    const result = system.command('a', a);
    expect(result.ok).toBe(true);
    const before = system.snapshot();
    expect(system.command('a', a)).toEqual(result);
    expect(system.snapshot()).toEqual(before);
    expect(system.command('a', { ...a, action: { ...a.action, quantity: 1 } }).error).toBe(
      'sequence',
    );
    expect(
      system.command('b', {
        ...a,
        sequence: 1,
        action: { ...a.action, to: { kind: 'backpack', actorId: 'b', index: 2 } },
      }).error,
    ).toBe('stale');
    expect(system.snapshot().items.filter((i) => i.id === cell.id)).toHaveLength(1);
  });
  it('snapshots cannot mutate the authority; disconnect drops old IDs and never grants kit twice', () => {
    const { system, find, send } = setup();
    const tool = find('tool');
    send({ type: 'bind', itemId: tool.id, index: 0 });
    const snapshot = system.snapshot();
    snapshot.items[0]!.quantity = 999;
    expect(find('tool').quantity).toBe(1);
    system.removeActor('a');
    expect(system.snapshot().items.find((i) => i.id === tool.id)?.location.kind).toBe('world');
    expect(system.addActor('a')).toBe(false);
    system.removeActor('a');
    expect(system.snapshot().items.filter((i) => i.id === tool.id)).toHaveLength(1);
  });
});
describe('resources and equipment use', () => {
  it('validates equip, durability and item cooldown across slot changes; rejects consume without charge', () => {
    const { system, find, send, equip, move } = setup();
    const id = find('tool').id;
    expect(send({ type: 'use', itemId: id }).error).toBe('equipment');
    equip(find('tool'));
    expect(send({ type: 'use', itemId: id }).ok).toBe(true);
    const before = system.snapshot();
    expect(send({ type: 'use', itemId: id }).error).toBe('cooldown');
    expect(system.snapshot()).toEqual(before);
    move(find('tool'), 0);
    equip(find('tool'));
    expect(send({ type: 'use', itemId: id }).error).toBe('cooldown');
    for (let i = 0; i < 3; i++) system.step(1);
    expect(send({ type: 'use', itemId: id }).ok).toBe(true);
    system.step(1);
    expect(send({ type: 'use', itemId: id }).error).toBe('broken');
  });
  it('a full battery rejects a cell without consuming; successful use clamps and is idempotent', () => {
    const { system, find, send, equip } = setup();
    const tool = find('tool'),
      cell = find('cell');
    const before = system.snapshot();
    expect(send({ type: 'use', itemId: cell.id, targetItemId: tool.id }).error).toBe('battery');
    expect(system.snapshot()).toEqual(before);
    equip(tool);
    send({ type: 'use', itemId: tool.id });
    const command = {
      sessionId: 'test',
      sequence: 4,
      expectedRevision: system.snapshot().revision,
      action: { type: 'use' as const, itemId: cell.id, targetItemId: tool.id },
    };
    expect(system.command('a', command).ok).toBe(true);
    system.command('a', command);
    expect(find('tool').battery).toBe(10);
    expect(find('cell').quantity).toBe(3);
  });
  it('recharges over time and stops on supply loss, damage, or tool change', () => {
    const { system, world, find, send, equip } = setup();
    const tool = find('tool');
    equip(tool);
    send({ type: 'use', itemId: tool.id });
    expect(send({ type: 'recharge', itemId: tool.id }).ok).toBe(true);
    system.step(0.5);
    expect(find('tool').battery).toBe(9);
    world.actor('a')!.atSupply = false;
    system.step(0.5);
    expect(find('tool').battery).toBe(9);
    world.actor('a')!.atSupply = true;
    send({ type: 'recharge', itemId: tool.id });
    world.actor('a')!.damaged = true;
    system.step(0.5);
    expect(find('tool').battery).toBe(9);
    world.actor('a')!.damaged = false;
    send({ type: 'recharge', itemId: tool.id });
    send({ type: 'select', itemId: find('cell').id });
    system.step(0.5);
    expect(find('tool').battery).toBe(9);
  });
  it('keeps deployed instances reserved when drained; capture lock prevents recall and transfer', () => {
    const config = {
      ...catalog,
      items: [
        item({
          slot: 'anchor',
          effect: 'anchor',
          batteryMax: 1,
          batteryCost: 0,
          energyMax: 1,
          energyDrain: 1,
          batteryDrain: 1,
          durabilityMax: 100,
        }),
      ],
      starter: [{ definitionId: 'tool', quantity: 1 }],
    };
    const { system, world, find, send } = setup(config);
    const id = find('tool').id;
    send({
      type: 'move',
      itemId: id,
      quantity: 1,
      to: { kind: 'equipment', actorId: 'a', slot: 'anchor' },
    });
    world.canDeploy = () => false;
    expect(send({ type: 'use', itemId: id }).error).toBe('reach');
    world.canDeploy = () => true;
    expect(send({ type: 'use', itemId: id }).ok).toBe(true);
    system.step(1);
    expect(find('tool')).toMatchObject({ active: false, deployed: true, battery: 0, energy: 0 });
    expect(send({ type: 'move', itemId: id, quantity: 1, to: { kind: 'world' } }).error).toBe(
      'locked',
    );
    world.locked.add(id);
    expect(send({ type: 'stop', itemId: id }).error).toBe('locked');
    world.locked.clear();
    expect(send({ type: 'stop', itemId: id }).ok).toBe(true);
    send({ type: 'recharge', itemId: id });
    system.step(0.5);
    expect(find('tool')).toMatchObject({ battery: 1, energy: 1 });
  });
});
