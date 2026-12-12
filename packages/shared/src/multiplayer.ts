import type { CooperativeSnapshot } from './cooperation.js';
import type { CharacterRoleId } from './characters.js';
import type { MissionCargo, MissionSnapshot } from './missions.js';
import type { NetworkSettings, NetworkWorld } from './network.js';

export const roomPhases = [
  'Waiting',
  'Preparing',
  'Loading',
  'Playing',
  'Extracting',
  'Results',
  'Closed',
] as const;
export type RoomPhase = (typeof roomPhases)[number];
export interface PlayerState {
  readonly id: string;
  readonly name: string;
  readonly connected: boolean;
  readonly ready: boolean;
  readonly loaded: boolean;
  readonly character: CharacterRoleId;
  readonly equipment: readonly string[];
}
/** World custody and location are always copied from the authoritative simulation. */
export interface EntityState {
  readonly id: string;
  readonly nodeId: string;
  readonly kind: MissionCargo['kind'];
  readonly custody: MissionCargo['custody'];
  readonly owner: string | null;
}
export interface MatchState {
  readonly cooperation?: CooperativeSnapshot | null;
  readonly id: string;
  readonly code: string;
  readonly phase: RoomPhase;
  readonly visibility: 'public' | 'private';
  readonly capacity: number;
  readonly hostId: string | null;
  readonly revision: number;
  readonly definitionId: string;
  readonly difficulty: MissionSnapshot['difficulty'];
  readonly startIn: number | null;
  readonly players: readonly PlayerState[];
  readonly entities: readonly EntityState[];
  readonly mission: MissionSnapshot | null;
  readonly network: NetworkSettings;
  readonly world: NetworkWorld | null;
}
export interface PublicRoom {
  readonly id: string;
  readonly host: string;
  readonly players: number;
  readonly capacity: number;
  readonly phase: 'Waiting' | 'Preparing';
  readonly definitionId: string;
}
