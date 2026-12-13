import type { MissionObjective } from './missions.js';

export const gameModeIds = [
  'story',
  'standard',
  'research',
  'endless',
  'custom',
  'training',
  'relaxed',
] as const;
export type GameModeId = (typeof gameModeIds)[number];
export const narrativeChannels = [
  'briefing',
  'researchLog',
  'artifactMemory',
  'environmentalClue',
  'dialogue',
  'archive',
] as const;
export type NarrativeChannel = (typeof narrativeChannels)[number];
export interface GameModeDefinition {
  readonly id: GameModeId;
  readonly name: string;
  readonly description: string;
  readonly missionId: string;
  readonly gameplay: {
    readonly deadlineSeconds: number | null;
    readonly hazards: boolean;
    readonly hazardSeconds: number;
    readonly minimumHazardSeconds: number;
    readonly waveSeconds: number | null;
    readonly wavePressure: number;
  };
  readonly rewards: {
    readonly economy: boolean;
    readonly progression: boolean;
    readonly salvage: boolean;
    readonly artifactFactor: number;
    readonly waveCredits: number;
    readonly waveCreditCap: number;
    readonly contractBonus: number;
    readonly optionalBonus: number;
    readonly captureCredits: number;
    readonly captureResearch: number;
    readonly discoveryResearch: number;
    readonly failureResearchCap: number;
    readonly returnBonus: number;
  };
}
export interface ChapterDefinition {
  readonly id: string;
  readonly order: number;
  readonly name: string;
  readonly recap: string;
  readonly prerequisite: string | null;
  readonly missions: readonly {
    readonly id: string;
    readonly name: string;
    readonly objectives: readonly MissionObjective[];
  }[];
}
export interface NarrativeEntry {
  readonly id: string;
  readonly chapterId: string;
  readonly channel: NarrativeChannel;
  readonly title: string;
  readonly body: string;
  readonly source: string;
  readonly unlock: 'start' | 'story' | 'research' | 'secret' | 'artifact' | 'complete';
  readonly lines: readonly { readonly speaker: string; readonly text: string }[];
}
export interface StoryCatalog {
  readonly version: string;
  readonly chapters: readonly ChapterDefinition[];
  readonly entries: readonly NarrativeEntry[];
  readonly modes: readonly GameModeDefinition[];
  readonly strings: Readonly<Record<'vi' | 'en', Readonly<Record<string, string>>>>;
}
export interface StorySave {
  readonly schemaVersion: 1;
  readonly contentVersion: string;
  completedMissions: string[];
  unlockedEntries: string[];
  readEntries: string[];
  dialogue: { entryId: string; line: number } | null;
}
export interface ModeMissionState {
  readonly definition: GameModeDefinition;
  readonly waves: number;
}
export interface CustomRoomRules {
  readonly missionId: 'collection' | 'research' | 'exploration' | 'stabilization';
  readonly deadlineSeconds: number;
  readonly hazards: boolean;
}
