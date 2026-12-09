import type { MissionAction } from '@da-hanh/shared';
import { expect, it } from 'vitest';
import { BaseSystem } from '@da-hanh/game-core';
import { baseCatalog } from '@da-hanh/content';
import { BASE_SAVE_KEY, LocalBaseController } from './BaseController.js';
function storage(raw: string | null = null) {
  const values = new Map<string, string>();
  if (raw !== null) values.set(BASE_SAVE_KEY, raw);
  return {
    getItem: (k: string) => values.get(k) ?? null,
    setItem: (k: string, v: string) => {
      values.set(k, v);
    },
  };
}
it('restores research, upgrades, equipment and decorations; offline time never advances or decays anything', async () => {
  const disk = storage(),
    s = new LocalBaseController(disk);
  await s.command({ type: 'research', id: 'study-ma-chuong', assistant: 'ma-chuong' });
  await s.advance(0.2);
  await s.command({ type: 'craft', id: 'field-cell' });
  await s.command({ type: 'upgrade', id: 'open-rest' });
  await s.command({ type: 'decorate', decorationId: 'lamp', socketId: 'rest.shelf', rotation: 2 });
  const restored = new LocalBaseController(disk);
  expect(restored.store.getState().state).toEqual(s.store.getState().state);
  expect(restored.store.getState().state.projects[0]!.progress).toBeCloseTo(0.25);
  expect(restored.store.getState().state.habitats[0]!.comfort).toBe(50);
});
it('quarantines incompatible saves without overwriting them, exports the original and recovers with explicit valid JSON', async () => {
  for (const raw of ['{broken', '', JSON.stringify({ version: 9 })]) {
    const disk = storage(raw),
      s = new LocalBaseController(disk);
    await s.command({ type: 'upgrade', id: 'open-rest' });
    await s.advance(0.2);
    await s.retrySave();
    expect(s.store.getState().corrupt).toBe(true);
    expect(disk.getItem(BASE_SAVE_KEY)).toBe(raw);
    expect(s.export()).toBe(raw);
    await s.restore('{bad');
    expect(s.store.getState().corrupt).toBe(true);
    expect(disk.getItem(BASE_SAVE_KEY)).toBe(raw);
    await s.restore(JSON.stringify(new BaseSystem(baseCatalog).snapshot()));
    expect(s.store.getState().corrupt).toBe(false);
  }
});
it('detects changes from another tab and never overwrites them; reload resumes from the latest state', async () => {
  const disk = storage(),
    a = new LocalBaseController(disk),
    b = new LocalBaseController(disk);
  await a.command({ type: 'upgrade', id: 'open-rest' });
  const saved = disk.getItem(BASE_SAVE_KEY);
  await b.command({ type: 'craft', id: 'field-cell' });
  expect(b.store.getState().conflict).toBe(true);
  expect(disk.getItem(BASE_SAVE_KEY)).toBe(saved);
  b.reload();
  await b.command({ type: 'craft', id: 'field-cell' });
  expect(b.store.getState().state.upgrades).toContain('open-rest');
  expect(b.store.getState().conflict).toBe(false);
});
it('reports failed writes and retries without charging the action again', async () => {
  const disk = storage();
  let failing = true;
  const s = new LocalBaseController({
    ...disk,
    setItem: (k, v) => {
      if (failing) throw new Error('quota');
      disk.setItem(k, v);
    },
  });
  await s.command({ type: 'craft', id: 'field-cell' });
  expect(s.store.getState().unsaved).toBe(true);
  failing = false;
  await s.retrySave();
  expect(s.store.getState().unsaved).toBe(false);
  expect(new LocalBaseController(disk).store.getState().state.equipment['field-cell']).toBe(1);
});
it('retains receipt deduplication and care quotas across reloads', async () => {
  const disk = storage(),
    s = new LocalBaseController(disk),
    g = {
      missionId: 'completed',
      credits: 100,
      research: 5,
      species: ['ma-chuong'],
      artifacts: ['bell'],
      extracted: true,
      exempt: false,
    };
  await s.grant(g);
  await s.command({ type: 'care', speciesId: 'ma-chuong' });
  await s.command({ type: 'care', speciesId: 'ma-chuong' });
  const next = new LocalBaseController(disk),
    before = next.export();
  await next.grant(g);
  expect(next.export()).toBe(before);
  await next.command({ type: 'care', speciesId: 'ma-chuong' });
  expect(next.store.getState().error).toBe('exhausted');
});
it('accepts cargo and budget only from the actual settled solo mission, then persists its receipt', async () => {
  const { MissionSystem } = await import('@da-hanh/game-core');
  const { missionCatalog, ghostCatalog, captureTuning } = await import('@da-hanh/content');
  const { baseGrantFromMission } = await import('./BaseController.js');
  const mission = new MissionSystem('base-return', missionCatalog, {
    ghost: ghostCatalog.ghosts[0]!,
    capture: captureTuning,
  });
  const actor = 'solo-investigator';
  mission.addActor(actor);
  let sequence = 0;
  const send = (action: MissionAction) =>
    expect(
      mission.command(actor, {
        missionId: mission.id,
        sequence: ++sequence,
        expectedRevision: mission.snapshot().revision,
        action,
      }).ok,
    ).toBe(true);
  const tick = (seconds: number) => {
    for (let i = 0; i < seconds * 30; i++) mission.step(1 / 30);
  };
  try {
    send({ type: 'prepare' });
    send({ type: 'ready' });
    send({ type: 'deploy' });
    send({ type: 'loaded' });
    send({ type: 'move', nodeId: 'platform' });
    tick(2);
    send({ type: 'pickup', itemId: 'bell' });
    send({ type: 'move', nodeId: 'entry' });
    tick(2);
    send({ type: 'deposit', itemId: 'bell' });
    tick(1);
    send({ type: 'launch', confirmedRevision: mission.snapshot().revision });
    tick(7);
    expect(baseGrantFromMission(mission.snapshot(), actor)).toBeNull();
    send({ type: 'settle' });
    const grant = baseGrantFromMission(mission.snapshot(), actor)!;
    expect(grant.artifacts).toEqual(['bell']);
    expect(grant.extracted).toBe(true);
    const disk = storage(),
      base = new LocalBaseController(disk);
    await base.grant(grant);
    expect(base.store.getState().state.credits).toBe(
      baseCatalog.rules.initialCredits + mission.snapshot().rewards[0]!.credits,
    );
    const restored = new LocalBaseController(disk);
    const before = restored.export();
    await restored.grant(grant);
    expect(restored.export()).toBe(before);
  } finally {
    mission.dispose();
  }
});
