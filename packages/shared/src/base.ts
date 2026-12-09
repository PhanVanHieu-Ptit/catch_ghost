import type { Locale } from './index.js';
export type BaseAreaId =
  'operations' | 'vault' | 'research' | 'habitat' | 'workshop' | 'rest' | 'simulation' | 'archives';
export interface BaseUpgrade {
  id: string;
  name: string;
  area: BaseAreaId;
  credits: number;
  researchRequired: number;
  requires: string | null;
  effect: 'area' | 'capacity' | 'research';
  value: number;
}
export interface ResearchProject {
  id: string;
  name: string;
  speciesId: string;
  workSeconds: number;
  credits: number;
  reward: number;
  clue: string;
}
export interface GhostHabitat {
  speciesId: string;
  active: boolean;
  comfort: number;
  careActions: number;
  researched: boolean;
}
export interface DecorationPlacement {
  decorationId: string;
  socketId: string;
  rotation: 0 | 1 | 2 | 3;
}
export interface CraftingRecipe {
  id: string;
  name: string;
  projectId: string | null;
  materials: number;
  credits: number;
  output: string;
  quantity: number;
}
export interface BaseCatalog {
  version: string;
  missionIds: string[];
  rules: {
    displaySlots: number;
    initialCredits: number;
    initialMaterials: number;
    initialCapacity: number;
    maxComfort: number;
    minimumComfort: number;
    initialComfort: number;
    careGain: number;
    careActions: number;
    expeditionLoss: number;
    researchComfort: number;
    researchCost: number;
    assistantMultiplier: number;
    materialsPerReturn: number;
  };
  areas: {
    id: BaseAreaId;
    name: string;
    position: [number, number, number];
    color: string;
    initial: boolean;
  }[];
  upgrades: BaseUpgrade[];
  projects: ResearchProject[];
  recipes: CraftingRecipe[];
  decorations: { id: string; name: string; color: string }[];
  sockets: { id: string; area: BaseAreaId; position: [number, number, number] }[];
  starterSpecies: string;
  starterArtifact: string;
  strings: Record<Locale, Record<string, string>>;
}
export interface BaseState {
  version: 1;
  contentVersion: string;
  revision: number;
  credits: number;
  materials: number;
  totalResearch: number;
  upgrades: string[];
  habitats: GhostHabitat[];
  artifacts: string[];
  displays: { artifactId: string; slot: number }[];
  projects: { id: string; progress: number; completed: boolean; assistant: string | null }[];
  activeProject: string | null;
  equipment: Record<string, number>;
  decorations: DecorationPlacement[];
  selectedMission: string;
  settledMissions: string[];
  trainingCompletions: number;
}
export type BaseAction =
  | { type: 'upgrade'; id: string }
  | { type: 'care' | 'activate' | 'archive'; speciesId: string }
  | { type: 'research'; id: string; assistant: string | null }
  | { type: 'craft'; id: string }
  | { type: 'decorate'; decorationId: string; socketId: string; rotation: 0 | 1 | 2 | 3 }
  | { type: 'removeDecoration'; socketId: string }
  | { type: 'display'; artifactId: string; slot: number }
  | { type: 'selectMission'; id: string };
export type BaseError =
  | 'funds'
  | 'locked'
  | 'prerequisite'
  | 'capacity'
  | 'comfort'
  | 'exhausted'
  | 'owned'
  | 'invalid'
  | 'stale'
  | 'permission'
  | 'busy';
/** Issued only by the local mission settlement adapter; never accept this from network input. */
export interface BaseMissionGrant {
  missionId: string;
  credits: number;
  research: number;
  species: string[];
  artifacts: string[];
  extracted: boolean;
  exempt: boolean;
}
