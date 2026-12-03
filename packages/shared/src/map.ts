import type { Vector3 } from './index.js';

export interface MapPosition {
  readonly x: number;
  readonly z: number;
}
export type DoorSide = 'north' | 'east' | 'south' | 'west';
export interface DoorConnector {
  readonly id: string;
  readonly side: DoorSide;
  readonly offset: number;
  readonly width: number;
  readonly height: number;
  readonly profile: string;
}
export interface SpawnPoint {
  readonly id: string;
  readonly kind: 'player' | 'loot' | 'ghost' | 'extraction' | 'event';
  readonly position: MapPosition;
  readonly radius: number;
}
export interface RoomDefinition {
  readonly id: string;
  readonly area: string;
  readonly labelKey: string;
  readonly size: MapPosition;
  readonly rotations: readonly number[];
  readonly doors: readonly DoorConnector[];
  readonly spawns: readonly SpawnPoint[];
  readonly obstacles: readonly {
    readonly id: string;
    readonly position: MapPosition;
    readonly size: Vector3;
  }[];
}
export interface MapTuning {
  readonly maxAttempts: number;
  readonly minimumLoops: number;
  readonly minimumExtractionHops: number;
  readonly agentRadius: number;
  readonly agentHeight: number;
  readonly cargoWidth: number;
  readonly clearance: number;
  readonly spawnSafeRadius: number;
  readonly lootMin: number;
  readonly lootMax: number;
  readonly ghostCount: number;
  readonly eventCount: number;
  readonly eventStartSeconds: number;
  readonly eventEndSeconds: number;
}
export interface MapKit {
  readonly id: string;
  readonly version: string;
  readonly labelKey: string;
  readonly cellSize: number;
  readonly wallHeight: number;
  readonly wallThickness: number;
  readonly requiredAreas: readonly string[];
  readonly entryArea: string;
  readonly extractionArea: string;
  readonly rooms: readonly RoomDefinition[];
  readonly lootTable: readonly string[];
  readonly ghostTable: readonly string[];
  readonly eventTable: readonly string[];
  readonly tuning: MapTuning;
}
export interface MapSeed {
  readonly value: string;
  readonly algorithmVersion: number;
  readonly kitId: string;
  readonly kitVersion: string;
}
export interface RoomInstance {
  readonly id: string;
  readonly definitionId: string;
  readonly area: string;
  readonly labelKey: string;
  readonly position: MapPosition;
  readonly rotation: number;
}
export interface MapConnection {
  readonly id: string;
  readonly fromRoom: string;
  readonly fromDoor: string;
  readonly toRoom: string;
  readonly toDoor: string;
}
export interface PlacedSpawn extends SpawnPoint {
  readonly roomId: string;
}
export interface LootSpawn extends PlacedSpawn {
  readonly kind: 'loot';
  readonly contentId: string;
}
export interface GhostSpawn extends PlacedSpawn {
  readonly kind: 'ghost';
  readonly contentId: string;
}
export interface ExtractionPoint extends PlacedSpawn {
  readonly kind: 'extraction';
}
/** Non-blocking presentation cues; these never mutate map topology. */
export interface EnvironmentEvent extends PlacedSpawn {
  readonly kind: 'event';
  readonly contentId: string;
  readonly atSeconds: number;
}
export interface NavigationNode {
  readonly id: string;
  readonly roomId: string;
  readonly position: MapPosition;
}
export interface NavigationEdge {
  readonly from: string;
  readonly to: string;
  readonly cost: number;
}
export interface NavigationGraph {
  readonly nodes: readonly NavigationNode[];
  readonly edges: readonly NavigationEdge[];
}
export interface MapCollider {
  readonly id: string;
  readonly roomId: string;
  readonly kind: 'floor' | 'wall' | 'obstacle';
  readonly position: Vector3;
  readonly size: Vector3;
}
export interface GeneratedMap {
  readonly seed: MapSeed;
  readonly attempt: number;
  readonly fallback: boolean;
  readonly rooms: readonly RoomInstance[];
  readonly connections: readonly MapConnection[];
  readonly playerSpawn: PlacedSpawn;
  readonly loot: readonly LootSpawn[];
  readonly ghosts: readonly GhostSpawn[];
  readonly events: readonly EnvironmentEvent[];
  readonly extraction: ExtractionPoint;
  readonly navigation: NavigationGraph;
  readonly colliders: readonly MapCollider[];
  readonly layoutHash: string;
  readonly hash: string;
}
export type MapIssueCode =
  | 'metadata'
  | 'room'
  | 'connectivity'
  | 'collision'
  | 'door'
  | 'navigation'
  | 'spawn'
  | 'safety'
  | 'content';
export interface MapValidationIssue {
  readonly code: MapIssueCode;
  readonly subject: string;
}
export interface MapValidationReport {
  readonly valid: boolean;
  readonly issues: readonly MapValidationIssue[];
}
