import { describe, expect, it } from 'vitest';
import {
  captureTuning,
  characterCatalog,
  economyCatalog,
  ghostCatalog,
  missionCatalog,
  parseStorySave,
  storyCatalog,
  storyCatalogSchema,
} from '@da-hanh/content';
import {
  CharacterAuthority,
  createSaveGame,
  GameModeRegistry,
  MemoryMissionSettlement,
  MissionSystem,
  ResourceTransactions,
  StoryProgression,
} from '@da-hanh/game-core';
import type { CustomRoomRules, GameModeId, MissionAction, StorySave } from '@da-hanh/shared';
const registry = new GameModeRegistry(storyCatalog);
function run(modeId: GameModeId, storyMissionId?: string, custom?: CustomRoomRules) {
  const run = registry.createMission(missionCatalog, modeId, {
    ...(storyMissionId ? { storyMissionId } : {}),
    ...(custom ? { custom } : {}),
  });
  const characters = new CharacterAuthority(characterCatalog);
  const settlement = new MemoryMissionSettlement();
  const system = new MissionSystem(
    `test-${modeId}-${storyMissionId}`,
    run.catalog,
    {
      ghost: ghostCatalog.ghosts[0]!,
      capture: captureTuning,
      definitionId: run.catalog.missions[0]!.id,
      gameMode: run.mode,
    },
    settlement,
    characters,
  );
  system.addActor('a');
  let sequence = 0;
  function send(action: MissionAction) {
    return system.command('a', {
      missionId: system.id,
      sequence: ++sequence,
      expectedRevision: system.snapshot().revision,
      action,
    });
  }
  function ok(action: MissionAction) {
    expect(send(action).error).toBeNull();
  }
  function tick(seconds: number) {
    for (let i = 0; i < Math.round(seconds * 30); i++) system.step(1 / 30);
  }
  function move(nodeId: string) {
    ok({ type: 'move', nodeId });
    tick(2.1);
  }
  function task() {
    ok({ type: 'task' });
    tick(3.1);
  }
  function launch() {
    ok({ type: 'launch', confirmedRevision: system.snapshot().revision });
    tick(7.2);
    expect(system.settle()).toBeNull();
    return system.snapshot().manifest!;
  }
  ok({ type: 'prepare' });
  ok({ type: 'ready' });
  ok({ type: 'deploy' });
  ok({ type: 'loaded' });
  return {
    system,
    send,
    ok,
    tick,
    move,
    task,
    launch,
    characters,
    settlement,
    catalog: run.catalog,
  };
}
describe('six-chapter narrative', () => {
  it('completes twelve actual missions in order, unlocks all channels and restores without replaying rewards', () => {
    let story = new StoryProgression(storyCatalog);
    for (const chapter of storyCatalog.chapters) {
      expect(story.available(chapter)).toBe(true);
      for (const [stage, mission] of chapter.missions.entries()) {
        expect(story.nextMission()).toBe(mission.id);
        story.begin(mission.id);
        const f = run('story', mission.id);
        f.move('platform');
        f.move('archive');
        f.task();
        f.move('secret');
        f.task();
        f.move('archive');
        f.move('platform');
        if (stage === 0) {
          f.move('ghost');
          f.task();
          f.move('platform');
        } else {
          f.ok({ type: 'pickup', itemId: 'bell' });
        }
        f.move('entry');
        if (stage === 1) {
          f.ok({ type: 'deposit', itemId: 'bell' });
          f.tick(1.1);
        }
        const manifest = f.launch();
        expect(manifest.outcome).toBe('Success');
        expect(story.settle(manifest, 'a')).toBe(true);
        const saved = story.snapshot();
        expect(story.settle(manifest, 'a')).toBe(true);
        expect(story.snapshot()).toEqual(saved);
        const balance = f.settlement.balance('a');
        f.system.settle();
        expect(f.settlement.balance('a')).toEqual(balance);
        story = new StoryProgression(
          storyCatalog,
          parseStorySave(JSON.parse(JSON.stringify(saved))),
        );
        f.system.dispose();
      }
      expect(story.completed(chapter.id)).toBe(true);
      expect(story.archive.entries().filter((e) => e.chapterId === chapter.id)).toHaveLength(6);
    }
    expect(story.nextMission()).toBeNull();
    expect(story.snapshot().completedMissions).toHaveLength(12);
    expect(story.archive.entries()).toHaveLength(36);
  });
  it('skips, replays, searches and resumes dialogue without completing a mission', () => {
    const story = new StoryProgression(storyCatalog);
    expect(() => story.archive.read('chapter-02-archive')).toThrow();
    expect(() => story.begin('chapter-02-mission-1')).toThrow();
    story.begin('chapter-01-mission-1');
    story.dialogue.open('chapter-01-dialogue');
    story.dialogue.next();
    const restored = new StoryProgression(storyCatalog, parseStorySave(story.snapshot()));
    expect(restored.dialogue.current()?.line).toBe(1);
    restored.dialogue.skip();
    expect(restored.dialogue.current()).toBeNull();
    expect(restored.snapshot().completedMissions).toEqual([]);
    restored.dialogue.open('chapter-01-dialogue');
    expect(restored.dialogue.current()?.line).toBe(0);
    restored.dialogue.next();
    restored.dialogue.next();
    restored.dialogue.next();
    expect(restored.dialogue.current()).toBeNull();
    expect(restored.archive.entries('receiving-not-a-word', 'en')).toEqual([]);
    expect(restored.archive.entries('bravery', 'en')).toHaveLength(1);
    const frozen = restored.snapshot();
    frozen.completedMissions.push('forged');
    expect(restored.snapshot().completedMissions).toEqual([]);
  });
  it('does not bank missing prerequisites, failed, sandbox or unextracted story success', () => {
    const f = run('story', 'chapter-02-mission-1');
    f.move('platform');
    f.move('ghost');
    f.task();
    f.move('platform');
    f.move('entry');
    const manifest = f.launch(),
      story = new StoryProgression(storyCatalog);
    expect(story.settle(manifest, 'a')).toBe(false);
    expect(
      story.settle({ ...manifest, definitionId: 'chapter-01-mission-1', outcome: 'Lost' }, 'a'),
    ).toBe(false);
    expect(
      story.settle(
        {
          ...manifest,
          definitionId: 'chapter-01-mission-1',
          players: [{ id: 'a', status: 'LeftBehind', discoveries: [] }],
        },
        'a',
      ),
    ).toBe(false);
    expect(
      story.settle(
        {
          ...manifest,
          definitionId: 'chapter-01-mission-1',
          gameMode: { definition: registry.get('relaxed'), waves: 0 },
        },
        'a',
      ),
    ).toBe(false);
    expect(
      story.settle({ ...manifest, definitionId: 'chapter-01-mission-1', objectives: [] }, 'a'),
    ).toBe(false);
    expect(story.snapshot().completedMissions).toEqual([]);
    f.system.dispose();
  });
});
describe('independent mode rules and rewards', () => {
  it.each(['custom', 'training', 'relaxed'] as const)(
    '%s cannot farm wallet, research, salvage, collections or XP',
    (mode) => {
      const f = run(mode);
      f.move('platform');
      f.ok({ type: 'pickup', itemId: 'bell' });
      f.move('archive');
      f.task();
      f.move('platform');
      f.move('entry');
      f.ok({ type: 'deposit', itemId: 'bell' });
      f.tick(1.1);
      const manifest = f.launch();
      const reward = f.system.snapshot().rewards[0]!;
      expect(reward).toMatchObject({ credits: 0, research: 0 });
      const before = createSaveGame(economyCatalog),
        after = new ResourceTransactions(economyCatalog).reward(before, manifest, 'a');
      expect(after.economy.wallet).toEqual(before.economy.wallet);
      expect(after.economy.collections).toEqual(before.economy.collections);
      expect(after.economy.paidDiscoveries).toEqual([]);
      expect(f.characters.player('a').snapshot()).toMatchObject({ xp: 0, credits: 0, research: 0 });
      f.system.dispose();
    },
  );
  it('research pays only research; custom tuning does not mutate other modes', () => {
    const f = run('research');
    f.move('platform');
    f.move('archive');
    f.task();
    f.move('platform');
    f.move('entry');
    const manifest = f.launch();
    expect(manifest.outcome).toBe('Success');
    expect(f.system.snapshot().rewards[0]).toMatchObject({ credits: 0, research: 10 });
    expect(f.characters.player('a').snapshot().xp).toBeGreaterThan(0);
    const c = registry.createMission(missionCatalog, 'custom', {
      custom: { missionId: 'research', deadlineSeconds: 120, hazards: false },
    });
    expect(c.catalog.nodes.every((n) => !n.hazard)).toBe(true);
    expect(registry.get('standard').gameplay).toMatchObject({
      deadlineSeconds: 600,
      hazards: true,
    });
    expect(missionCatalog.rules.deadlineSeconds).toBe(600);
    (c.catalog.missions[0]!.name as { en: string }).en = 'Changed only in this run';
    expect(missionCatalog.missions.find((m) => m.id === 'research')!.name.en).not.toBe(
      'Changed only in this run',
    );
    expect(() =>
      registry.createMission(missionCatalog, 'custom', {
        custom: { missionId: 'research', deadlineSeconds: NaN, hazards: false },
      }),
    ).toThrow();
    expect(
      f.send({ type: 'configure', definitionId: 'collection', difficulty: 'unstable' }).ok,
    ).toBe(false);
    f.system.dispose();
  });
  it('standard honors its deadline; relaxed has no deadline and disables downing', () => {
    const standard = run('standard');
    standard.tick(600.1);
    expect(standard.system.snapshot().manifest?.reason).toBe('deadline');
    const relaxed = run('relaxed');
    relaxed.move('platform');
    relaxed.move('relay');
    relaxed.tick(1900);
    relaxed.system.down('a');
    expect(relaxed.system.snapshot()).toMatchObject({ phase: 'Exploring', manifest: null });
    expect(relaxed.system.snapshot().actors[0]?.status).toBe('Active');
    standard.system.dispose();
    relaxed.system.dispose();
  });
  it('endless survives repeated waves, escalates hazards and banks wave credits only on extraction', () => {
    const f = run('endless');
    f.move('platform');
    f.move('relay');
    f.task();
    f.move('platform');
    f.move('entry');
    f.tick(45);
    f.move('platform');
    f.move('relay');
    f.task();
    f.move('platform');
    f.move('entry');
    f.tick(45);
    expect(f.system.snapshot().gameMode?.waves).toBe(2);
    const m = f.launch();
    expect(m.outcome).toBe('Success');
    expect(f.system.snapshot().rewards[0]!.breakdown.objectives).toBeGreaterThanOrEqual(140);
    const idle = run('endless');
    idle.tick(90);
    expect(idle.system.snapshot().gameMode?.waves).toBe(0);
    idle.system.dispose();
    const failed = run('endless');
    failed.tick(90);
    failed.move('platform');
    failed.move('relay');
    failed.tick(9);
    expect(failed.system.snapshot().actors[0]?.status).toBe('Downed');
    failed.tick(31);
    expect(failed.system.snapshot().manifest?.outcome).toBe('Lost');
    failed.system.settle();
    expect(failed.system.snapshot().rewards[0]).toMatchObject({ credits: 0, research: 0 });
    f.system.dispose();
    failed.system.dispose();
  });
});
it('rejects cycles, missing translations, cross-references and incompatible/corrupt saves', () => {
  const clone = () => JSON.parse(JSON.stringify(storyCatalog)) as typeof storyCatalog;
  const cycle = clone();
  (cycle.chapters[0] as { prerequisite: string }).prerequisite = 'chapter-06';
  expect(storyCatalogSchema.safeParse(cycle).success).toBe(false);
  const missing = clone();
  delete (missing.strings.en as Record<string, string>)['story.chapter-01.name'];
  expect(storyCatalogSchema.safeParse(missing).success).toBe(false);
  const story = new StoryProgression(storyCatalog);
  const invalid: StorySave = { ...story.snapshot(), completedMissions: ['chapter-02-mission-1'] };
  expect(() => parseStorySave(invalid)).toThrow();
  expect(() =>
    parseStorySave({ ...story.snapshot(), unlockedEntries: ['chapter-06-archive'] }),
  ).toThrow();
  expect(() => parseStorySave({ ...story.snapshot(), schemaVersion: 2 })).toThrow();
});
