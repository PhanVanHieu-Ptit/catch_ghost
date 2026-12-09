import { expect, it } from 'vitest';
import { BaseSystem } from '@da-hanh/game-core';
import { baseCatalog } from '@da-hanh/content';
import { BaseSession } from './BaseSession.js';
it('uses actual Rapier colliders for locked areas and removes gates after committed upgrades', async () => {
  const s = await BaseSession.load(() => undefined);
  try {
    const origin = { x: 0, y: 1, z: -17 },
      right = { x: 1, y: 0, z: 0 },
      left = { x: -1, y: 0, z: 0 };
    expect(s.physics.trace(origin, right, 3, 'player')).toBe('gate.simulation');
    expect(s.physics.trace(origin, left, 3, 'player')).toBe('gate.rest');
    const base = new BaseSystem(baseCatalog);
    base.command({ type: 'upgrade', id: 'open-simulation' }, 0);
    s.sync(base.snapshot());
    expect(s.physics.trace(origin, right, 3, 'player')).toBeNull();
    expect(s.physics.trace(origin, left, 3, 'player')).toBe('gate.rest');
    s.loop.advance(1 / 30);
    expect(s.store.getState().opened).toBeNull();
  } finally {
    s.dispose();
  }
});
it('the initial operations console is reachable through the same player input and raycast path', async () => {
  const s = await BaseSession.load(() => undefined);
  try {
    for (let i = 0; i < 12; i++) s.loop.advance(1 / 30);
    expect(s.store.getState().target).toBe('operations');
    s.open();
    expect(s.loop.paused).toBe(true);
    expect(s.store.getState().opened).toBe('operations');
    s.close();
    expect(s.loop.paused).toBe(false);
  } finally {
    s.dispose();
  }
});
