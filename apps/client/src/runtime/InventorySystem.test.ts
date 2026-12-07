import { expect, it } from 'vitest';
import { inventoryCatalog } from '@da-hanh/content';
import { InventoryBench, InventorySystem } from '@da-hanh/game-core';
import type { InventoryAction } from '@da-hanh/shared';
it('equips and uses every requested device through actual content and authority readings', () => {
  const bench = new InventoryBench();
  bench.join('solo');
  const system = new InventorySystem('lab', inventoryCatalog, bench);
  expect(system.addActor('solo')).toBe(true);
  let sequence = 0;
  const command = (action: InventoryAction) =>
    system.command('solo', {
      sessionId: 'lab',
      sequence: ++sequence,
      expectedRevision: system.snapshot().revision,
      action,
    });
  for (const d of inventoryCatalog.items.filter((i) => i.slot !== null)) {
    const item = system.snapshot().items.find((i) => i.definitionId === d.id)!;
    if (d.slot === 'bag') continue;
    const slot = d.slot!;
    const existing = system
      .snapshot()
      .items.find((i) => i.location.kind === 'equipment' && i.location.slot === slot);
    if (existing)
      expect(
        command({
          type: 'move',
          itemId: existing.id,
          quantity: 1,
          to: { kind: 'backpack', actorId: 'solo', index: 9 },
        }).ok,
      ).toBe(true);
    expect(
      command({
        type: 'move',
        itemId: item.id,
        quantity: 1,
        to: { kind: 'equipment', actorId: 'solo', slot },
      }).ok,
    ).toBe(true);
    expect(command({ type: 'use', itemId: item.id }).ok).toBe(true);
    const effect = system.snapshot().effects.at(-1)!;
    expect(effect.kind).toBe(d.effect);
    if (['scan', 'image', 'bearing', 'drone'].includes(d.effect))
      expect(effect.targets).toEqual(['signal-13']);
    if (existing)
      expect(
        command({
          type: 'move',
          itemId: existing.id,
          quantity: 1,
          to: {
            kind: 'backpack',
            actorId: 'solo',
            index: item.location.kind === 'backpack' ? item.location.index : 0,
          },
        }).ok,
      ).toBe(true);
  }
  const scanner = system.snapshot().items.find((i) => i.definitionId === 'anomaly-scanner')!;
  const battery = scanner.battery;
  system.step(1);
  expect(system.snapshot().items.find((i) => i.id === scanner.id)?.battery).toBe(battery);
  expect(
    system.snapshot().items.find((i) => i.definitionId === 'resonance-light')?.battery,
  ).toBeLessThan(100);
  system.dispose();
});
