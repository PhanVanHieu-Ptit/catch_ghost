import {
  AppError,
  type ChapterDefinition,
  type CustomRoomRules,
  type GameModeDefinition,
  type GameModeId,
  type Locale,
  type MissionCatalog,
  type MissionManifest,
  type MissionRules,
  type NarrativeEntry,
  type StoryCatalog,
  type StorySave,
} from '@da-hanh/shared';
const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
/** Shared by simulation and HUD so escalating hazards use the same threshold. */
export function gameModeHazardSeconds(
  rules: Pick<MissionRules, 'hazardSeconds'>,
  mode: GameModeDefinition | undefined,
  time: number,
): number {
  const wave = mode?.gameplay.waveSeconds
    ? Math.floor((time + 1e-8) / mode.gameplay.waveSeconds)
    : 0;
  return Math.max(
    mode?.gameplay.minimumHazardSeconds ?? 0,
    rules.hazardSeconds / (1 + wave * (mode?.gameplay.wavePressure ?? 0)),
  );
}
export function createStorySave(catalog: StoryCatalog): StorySave {
  return {
    schemaVersion: 1,
    contentVersion: catalog.version,
    completedMissions: [],
    unlockedEntries: [],
    readEntries: [],
    dialogue: null,
  };
}
export class ArchiveSystem {
  constructor(
    private readonly catalog: StoryCatalog,
    private readonly save: StorySave,
  ) {}
  unlock(id: string): void {
    if (!this.catalog.entries.some((e) => e.id === id))
      throw new AppError('STORY_ENTRY', 'Unknown archive entry');
    if (!this.save.unlockedEntries.includes(id)) this.save.unlockedEntries.push(id);
  }
  read(id: string): NarrativeEntry {
    const entry = this.entries().find((e) => e.id === id);
    if (!entry) throw new AppError('STORY_LOCKED', 'Archive is locked');
    if (!this.save.readEntries.includes(id)) this.save.readEntries.push(id);
    return copy(entry);
  }
  entries(query = '', locale: Locale = 'vi'): NarrativeEntry[] {
    const needle = query.toLocaleLowerCase(locale);
    return copy(
      this.catalog.entries.filter(
        (e) =>
          this.save.unlockedEntries.includes(e.id) &&
          `${this.catalog.strings[locale][e.title]} ${this.catalog.strings[locale][e.body]} ${e.lines.map((l) => this.catalog.strings[locale][l.text]).join(' ')}`
            .toLocaleLowerCase(locale)
            .includes(needle),
      ),
    );
  }
}
/** Reader state never controls objectives, rewards or chapter completion. */
export class DialogueSystem {
  constructor(
    private readonly archive: ArchiveSystem,
    private readonly save: StorySave,
  ) {}
  open(id: string): void {
    const entry = this.archive.entries().find((e) => e.id === id);
    if (!entry?.lines.length) throw new AppError('STORY_DIALOGUE', 'Dialogue is unavailable');
    this.save.dialogue = { entryId: id, line: 0 };
  }
  current(): { entry: NarrativeEntry; line: number } | null {
    const cursor = this.save.dialogue;
    const entry = cursor && this.archive.entries().find((e) => e.id === cursor.entryId);
    return entry && cursor ? { entry, line: cursor.line } : null;
  }
  next(): void {
    const current = this.current();
    if (!current) return;
    if (current.line + 1 >= current.entry.lines.length) this.skip();
    else this.save.dialogue = { entryId: current.entry.id, line: current.line + 1 };
  }
  skip(): void {
    if (this.save.dialogue) this.archive.read(this.save.dialogue.entryId);
    this.save.dialogue = null;
  }
}
/** Per-player authority: accepts settled manifests, never a client completion toggle. */
export class StoryProgression {
  private readonly save: StorySave;
  readonly archive: ArchiveSystem;
  readonly dialogue: DialogueSystem;
  constructor(
    private readonly catalog: StoryCatalog,
    restored: StorySave = createStorySave(catalog),
  ) {
    this.save = copy(restored);
    this.archive = new ArchiveSystem(catalog, this.save);
    this.dialogue = new DialogueSystem(this.archive, this.save);
  }
  snapshot(): StorySave {
    return copy(this.save);
  }
  completed(chapterId: string): boolean {
    const chapter = this.catalog.chapters.find((c) => c.id === chapterId);
    return !!chapter && chapter.missions.every((m) => this.save.completedMissions.includes(m.id));
  }
  available(chapter: ChapterDefinition): boolean {
    return chapter.prerequisite === null || this.completed(chapter.prerequisite);
  }
  canPlay(missionId: string): boolean {
    const all = [...this.catalog.chapters]
      .sort((a, b) => a.order - b.order)
      .flatMap((c) => c.missions);
    const index = all.findIndex((m) => m.id === missionId);
    return (
      index >= 0 && all.slice(0, index).every((m) => this.save.completedMissions.includes(m.id))
    );
  }
  nextMission(): string | null {
    return (
      [...this.catalog.chapters]
        .sort((a, b) => a.order - b.order)
        .flatMap((c) => c.missions)
        .find((m) => !this.save.completedMissions.includes(m.id))?.id ?? null
    );
  }
  begin(missionId: string): void {
    if (!this.canPlay(missionId))
      throw new AppError('STORY_LOCKED', 'Story prerequisites are incomplete');
    const chapter = this.catalog.chapters.find((c) => c.missions.some((m) => m.id === missionId))!;
    for (const e of this.catalog.entries.filter(
      (e) => e.chapterId === chapter.id && e.unlock === 'start',
    ))
      this.archive.unlock(e.id);
  }
  settle(manifest: MissionManifest, playerId: string): boolean {
    const mission = this.catalog.chapters
      .flatMap((c) => c.missions)
      .find((m) => m.id === manifest.definitionId);
    if (
      !mission ||
      mission.objectives
        .filter((o) => o.required)
        .some(
          (expected) =>
            !manifest.objectives.some(
              (actual) =>
                actual.id === expected.id &&
                actual.metric === expected.metric &&
                actual.required &&
                actual.current >= expected.target &&
                actual.state === 'Committed',
            ),
        ) ||
      manifest.gameMode?.definition.id !== 'story' ||
      manifest.training ||
      manifest.outcome !== 'Success' ||
      !manifest.objectives.filter((o) => o.required).every((o) => o.state === 'Committed') ||
      !this.canPlay(manifest.definitionId)
    )
      return false;
    const player = manifest.players.find((p) => p.id === playerId);
    if (player?.status !== 'Extracted') return false;
    const chapter = this.catalog.chapters.find((c) =>
      c.missions.some((m) => m.id === manifest.definitionId),
    )!;
    this.begin(manifest.definitionId);
    if (!this.save.completedMissions.includes(manifest.definitionId))
      this.save.completedMissions.push(manifest.definitionId);
    const facts = new Set<string>();
    for (const d of player.discoveries) facts.add(d.split('/')[0]!);
    if (manifest.cargo.some((c) => c.kind === 'artifact' && c.custody === 'extracted'))
      facts.add('artifact');
    if (this.completed(chapter.id)) facts.add('complete');
    for (const e of this.catalog.entries.filter(
      (e) => e.chapterId === chapter.id && facts.has(e.unlock),
    ))
      this.archive.unlock(e.id);
    return true;
  }
}
/** Produces a private catalog per run so configuration cannot leak between modes. */
export class GameModeRegistry {
  private readonly catalog: StoryCatalog;
  constructor(catalog: StoryCatalog) {
    this.catalog = copy(catalog);
  }
  list(): readonly GameModeDefinition[] {
    return copy(this.catalog.modes);
  }
  get(id: GameModeId): GameModeDefinition {
    const mode = this.catalog.modes.find((m) => m.id === id);
    if (!mode) throw new AppError('GAME_MODE', 'Unknown game mode');
    return copy(mode);
  }
  createMission(
    base: MissionCatalog,
    id: GameModeId,
    options: { storyMissionId?: string; custom?: CustomRoomRules } = {},
  ): { catalog: MissionCatalog; mode: GameModeDefinition } {
    let mode = this.get(id);
    if (id === 'custom' && options.custom) {
      const c = options.custom;
      if (
        !['collection', 'research', 'exploration', 'stabilization'].includes(c.missionId) ||
        !Number.isInteger(c.deadlineSeconds) ||
        c.deadlineSeconds < 120 ||
        c.deadlineSeconds > 1800 ||
        typeof c.hazards !== 'boolean'
      )
        throw new AppError('GAME_MODE', 'Invalid custom rules');
      mode = {
        ...mode,
        missionId: c.missionId,
        gameplay: { ...mode.gameplay, deadlineSeconds: c.deadlineSeconds, hazards: c.hazards },
      };
    }
    const story = this.catalog.chapters
      .flatMap((c) => c.missions)
      .find((m) => m.id === options.storyMissionId);
    const definition = base.missions.find((m) => m.id === mode.missionId);
    if (!definition || (id === 'story' && !story))
      throw new AppError('GAME_MODE', 'Missing mode mission');
    const catalog = copy(base);
    return {
      mode,
      catalog: {
        ...catalog,
        version: `${base.version}/${this.catalog.version}/${id}`,
        rules: {
          ...catalog.rules,
          contractBonus: mode.rewards.contractBonus,
          optionalBonus: mode.rewards.optionalBonus,
          captureCredits: mode.rewards.captureCredits,
          captureResearch: mode.rewards.captureResearch,
          discoveryResearch: mode.rewards.discoveryResearch,
          failureResearchCap: mode.rewards.failureResearchCap,
          returnBonus: mode.rewards.returnBonus,
          deadlineSeconds: mode.gameplay.deadlineSeconds ?? 1800,
          hazardSeconds: mode.gameplay.hazardSeconds,
        },
        nodes: catalog.nodes.map((n) => ({
          ...n,
          hazard: mode.gameplay.hazards && n.hazard,
          ...(id === 'story' && n.task === 'story'
            ? {
                name: {
                  vi: this.catalog.strings.vi['story.controlDesk']!,
                  en: this.catalog.strings.en['story.controlDesk']!,
                },
              }
            : {}),
        })),
        missions: [
          id === 'story' && story
            ? {
                ...definition,
                id: story.id,
                name: {
                  vi: this.catalog.strings.vi[story.name]!,
                  en: this.catalog.strings.en[story.name]!,
                },
                objectives: copy(story.objectives),
              }
            : copy(definition),
        ],
      },
    };
  }
}
