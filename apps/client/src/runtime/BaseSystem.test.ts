import { describe, expect, it } from 'vitest';
import { BaseSystem } from '@da-hanh/game-core';
import { baseCatalog, parseBaseState, baseCatalogSchema } from '@da-hanh/content';
import type { BaseAction, BaseMissionGrant } from '@da-hanh/shared';
const grant = (missionId = 'mission-1'): BaseMissionGrant => ({
  missionId,
  credits: 100,
  research: 10,
  species: ['ke-trong-guong', 'ma-gia-vat', 'den-lac'],
  artifacts: ['bell'],
  extracted: true,
  exempt: false,
});
const send = (s: BaseSystem, a: BaseAction) => s.command(a, s.snapshot().revision);
const finish = (s: BaseSystem) => {
  for (let i = 0; i < 600; i++) s.step(1 / 30);
};
describe('Station 13 base authority', () => {
  it('commits upgrades atomically with permissions, prerequisites, funds and stale revision checks', () => {
    const s = new BaseSystem(baseCatalog),
      before = s.snapshot();
    expect(s.command({ type: 'upgrade', id: 'open-rest' }, 0, false)).toBe('permission');
    expect(s.command({ type: 'upgrade', id: 'open-rest' }, 0, true, false)).toBe('locked');
    expect(send(s, { type: 'upgrade', id: 'research-tools' })).toBe('prerequisite');
    expect(s.snapshot()).toEqual(before);
    expect(send(s, { type: 'upgrade', id: 'open-rest' })).toBeNull();
    expect(s.areaUnlocked('rest')).toBe(true);
    expect(s.snapshot().credits).toBe(before.credits - 40);
    expect(send(s, { type: 'upgrade', id: 'open-rest' })).toBe('owned');
    expect(s.command({ type: 'upgrade', id: 'open-simulation' }, 0)).toBe('stale');
    send(s, { type: 'upgrade', id: 'open-simulation' });
    send(s, { type: 'upgrade', id: 'open-archives' });
    expect(send(s, { type: 'upgrade', id: 'open-rest' })).toBe('owned');
    expect(parseBaseState(s.snapshot())).toEqual(s.snapshot());
  });
  it('archives overflow, deduplicates species and extracted artifacts, and applies each mission exactly once', () => {
    const s = new BaseSystem(baseCatalog);
    expect(s.grant(grant())).toBe(true);
    const after = s.snapshot();
    expect(after.habitats).toHaveLength(4);
    expect(after.habitats.filter((h) => h.active)).toHaveLength(2);
    expect(after.artifacts).toContain('bell');
    expect(after.habitats[0]!.comfort).toBe(55);
    expect(s.grant(grant())).toBe(false);
    expect(s.snapshot()).toEqual(after);
    s.grant(grant('mission-2'));
    expect(s.snapshot().habitats).toHaveLength(4);
    expect(s.snapshot().artifacts.filter((a) => a === 'bell')).toHaveLength(1);
    expect(send(s, { type: 'activate', speciesId: 'den-lac' })).toBe('capacity');
    send(s, { type: 'archive', speciesId: 'ma-chuong' });
    expect(send(s, { type: 'activate', speciesId: 'den-lac' })).toBeNull();
    expect(parseBaseState(s.snapshot())).toEqual(s.snapshot());
  });
  it('has no offline decay, finite reload-safe care, expedition floor and exempt tutorial/abort', () => {
    const s = new BaseSystem(baseCatalog);
    send(s, { type: 'care', speciesId: 'ma-chuong' });
    send(s, { type: 'care', speciesId: 'ma-chuong' });
    const restored = new BaseSystem(baseCatalog, parseBaseState(s.snapshot()));
    expect(send(restored, { type: 'care', speciesId: 'ma-chuong' })).toBe('exhausted');
    for (let i = 0; i < 900; i++) restored.step(1 / 30);
    expect(restored.snapshot().habitats[0]!.comfort).toBe(80);
    const before = restored.snapshot();
    restored.grant({ ...grant(), exempt: true });
    expect(restored.snapshot()).toEqual(before);
    for (let i = 0; i < 20; i++)
      restored.grant({ ...grant(String(i)), species: [], artifacts: [] });
    expect(restored.snapshot().habitats[0]!.comfort).toBe(30);
    send(restored, { type: 'care', speciesId: 'ma-chuong' });
    send(restored, { type: 'care', speciesId: 'ma-chuong' });
    expect(restored.snapshot().habitats[0]!.comfort).toBe(50);
  });
  it('uses active spirits to assist persistent research, unlock clues and recipes once, and protects active researchers', () => {
    const s = new BaseSystem(baseCatalog);
    expect(send(s, { type: 'craft', id: 'coil-ma-chuong' })).toBe('prerequisite');
    expect(send(s, { type: 'research', id: 'study-ma-chuong', assistant: 'den-lac' })).toBe(
      'prerequisite',
    );
    const initial = s.snapshot();
    expect(send(s, { type: 'research', id: 'study-ma-chuong', assistant: 'ma-chuong' })).toBeNull();
    expect(s.snapshot().habitats[0]!.comfort).toBe(50);
    for (let i = 0; i < 30; i++) s.step(1 / 30);
    expect(s.snapshot().projects[0]!.progress).toBeCloseTo(1.25);
    expect(send(s, { type: 'archive', speciesId: 'ma-chuong' })).toBe('busy');
    const restored = new BaseSystem(baseCatalog, parseBaseState(s.snapshot()));
    finish(restored);
    expect(restored.snapshot().totalResearch).toBe(5);
    expect(restored.snapshot().projects[0]!.completed).toBe(true);
    expect(send(restored, { type: 'research', id: 'study-ma-chuong', assistant: null })).toBe(
      'owned',
    );
    expect(restored.snapshot().totalResearch).toBe(5);
    expect(restored.snapshot().habitats[0]!.comfort).toBe(50);
    expect(send(restored, { type: 'craft', id: 'coil-ma-chuong' })).toBeNull();
    expect(restored.snapshot().equipment['survey-coil-ma-chuong']).toBe(1);
    expect(restored.snapshot().credits).toBe(initial.credits - 20);
    expect(restored.snapshot().materials).toBe(initial.materials - 3);
    expect(send(restored, { type: 'upgrade', id: 'research-tools' })).toBeNull();
    expect(parseBaseState(restored.snapshot())).toEqual(restored.snapshot());
  });
  it('never consumes resources on failed crafting and creates the configured quantity on success', () => {
    const s = new BaseSystem(baseCatalog);
    for (let i = 0; i < 6; i++) expect(send(s, { type: 'craft', id: 'field-cell' })).toBeNull();
    const before = s.snapshot();
    expect(send(s, { type: 'craft', id: 'field-cell' })).toBe('funds');
    expect(s.snapshot()).toEqual(before);
    expect(before.equipment['field-cell']).toBe(6);
  });
  it('moves and stores decorations for free with locked sockets rejected; displays only owned artifacts', () => {
    const s = new BaseSystem(baseCatalog);
    expect(
      send(s, { type: 'decorate', decorationId: 'lamp', socketId: 'rest.shelf', rotation: 0 }),
    ).toBe('locked');
    expect(
      send(s, {
        type: 'decorate',
        decorationId: 'lamp',
        socketId: 'operations.shelf',
        rotation: 1,
      }),
    ).toBeNull();
    send(s, { type: 'decorate', decorationId: 'lamp', socketId: 'research.shelf', rotation: 3 });
    expect(s.snapshot().decorations).toEqual([
      { decorationId: 'lamp', socketId: 'research.shelf', rotation: 3 },
    ]);
    expect(send(s, { type: 'display', artifactId: 'bell', slot: 0 })).toBe('invalid');
    send(s, { type: 'display', artifactId: baseCatalog.starterArtifact, slot: 0 });
    send(s, { type: 'display', artifactId: baseCatalog.starterArtifact, slot: 2 });
    expect(s.snapshot().displays).toHaveLength(1);
    expect(s.snapshot().credits).toBe(baseCatalog.rules.initialCredits);
    expect(parseBaseState(s.snapshot())).toEqual(s.snapshot());
    send(s, { type: 'removeDecoration', socketId: 'research.shelf' });
    expect(s.snapshot().decorations).toEqual([]);
  });
  it('selects only real missions and practice never grants currency', () => {
    const s = new BaseSystem(baseCatalog);
    expect(send(s, { type: 'selectMission', id: 'nope' })).toBe('invalid');
    expect(send(s, { type: 'selectMission', id: 'research' })).toBeNull();
    s.completeTraining();
    expect(s.snapshot().trainingCompletions).toBe(0);
    send(s, { type: 'upgrade', id: 'open-simulation' });
    const before = s.snapshot();
    s.completeTraining();
    expect(s.snapshot().trainingCompletions).toBe(1);
    expect(s.snapshot().credits).toBe(before.credits);
    expect(s.snapshot().totalResearch).toBe(before.totalResearch);
  });
  it('rejects corrupt/unknown/duplicate/cross-referenced saves and invalid catalog tuning', () => {
    const fresh = new BaseSystem(baseCatalog).snapshot();
    for (const patch of [
      { version: 9 },
      { credits: -1 },
      { selectedMission: 'nope' },
      { upgrades: ['open-rest', 'open-rest'] },
      { activeProject: 'missing' },
      { decorations: [{ decorationId: 'lamp', socketId: 'rest.shelf', rotation: 0 }] },
      { displays: [{ artifactId: 'missing', slot: 1 }] },
      { habitats: [{ ...fresh.habitats[0], comfort: NaN }] },
      { equipment: { forged: 2 } },
      { artifacts: ['forged'] },
      { projects: [] },
    ])
      expect(() => parseBaseState({ ...fresh, ...patch })).toThrow();
    expect(() =>
      baseCatalogSchema.parse({
        ...baseCatalog,
        rules: { ...baseCatalog.rules, researchComfort: 500 },
      }),
    ).toThrow();
  });
});
