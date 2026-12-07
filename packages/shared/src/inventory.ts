import type { Vector3 } from './index.js';

export const equipmentSlots = ['body', 'hand', 'utility', 'anchor', 'drone', 'bag'] as const;
export type EquipmentSlotId = (typeof equipmentSlots)[number];
export type InventoryEffectKind =
  'light' | 'scan' | 'image' | 'bearing' | 'sound' | 'anchor' | 'drone' | 'bag' | 'cell';
export interface ItemDefinition {
  id: string;
  name: { vi: string; en: string };
  description: { vi: string; en: string };
  slot: EquipmentSlotId | null;
  stackLimit: number;
  weightGrams: number;
  durabilityMax: number;
  batteryMax: number;
  energyMax: number;
  batteryCost: number;
  energyCost: number;
  batteryDrain: number;
  energyDrain: number;
  wear: number;
  cooldown: number;
  capacityBonus: number;
  effect: InventoryEffectKind;
}
export interface InventoryCatalog {
  version: string;
  backpackSlots: number;
  quickSlots: number;
  maxWeightGrams: number;
  reach: number;
  rechargeRate: number;
  cellCharge: number;
  items: readonly ItemDefinition[];
  starter: readonly { definitionId: string; quantity: number }[];
}
export type InventoryLocation =
  | { kind: 'backpack'; actorId: string; index: number }
  | { kind: 'equipment'; actorId: string; slot: EquipmentSlotId }
  | { kind: 'world'; position: Vector3 };
export interface InventoryItem {
  id: string;
  definitionId: string;
  originAccountId: string;
  quantity: number;
  durability: number;
  battery: number;
  energy: number;
  readyAt: number;
  active: boolean;
  deployed: boolean;
  location: InventoryLocation;
}
export interface InventoryActor {
  id: string;
  quickSlots: (string | null)[];
  selectedItemId: string | null;
  rechargingItemId: string | null;
}
export interface InventoryEffect {
  sequence: number;
  actorId: string;
  itemId: string;
  kind: InventoryEffectKind;
  /** Authority supplied readings; UI cannot invent scan/photograph/compass results. */
  targets: string[];
  position: Vector3;
  expiresAt: number;
}
export interface InventorySnapshot {
  sessionId: string;
  revision: number;
  time: number;
  actors: InventoryActor[];
  items: InventoryItem[];
  effects: InventoryEffect[];
}
export type InventoryDestination =
  | { kind: 'backpack'; actorId: string; index: number }
  | { kind: 'equipment'; actorId: string; slot: EquipmentSlotId }
  | { kind: 'world' };
export type InventoryAction =
  | { type: 'move'; itemId: string; quantity: number; to: InventoryDestination }
  | { type: 'bind'; itemId: string | null; index: number }
  | { type: 'select'; itemId: string }
  | { type: 'use'; itemId: string; targetItemId?: string | undefined }
  | { type: 'stop'; itemId: string }
  | { type: 'recharge'; itemId: string };
export interface InventoryCommand {
  sessionId: string;
  sequence: number;
  expectedRevision: number;
  action: InventoryAction;
}
export const inventoryErrors = [
  'invalid',
  'stale',
  'sequence',
  'ownership',
  'capacity',
  'weight',
  'stack',
  'occupied',
  'reach',
  'consent',
  'locked',
  'broken',
  'battery',
  'energy',
  'cooldown',
  'equipment',
  'supply',
] as const;
export type InventoryError = (typeof inventoryErrors)[number];
export interface InventoryReceipt {
  sequence: number;
  ok: boolean;
  error: InventoryError | null;
  revision: number;
}
/** Trusted simulation/physics facts, never part of the client command payload. */
export interface InventoryActorFacts {
  position: Vector3;
  active: boolean;
  connected: boolean;
  freeHand: boolean;
  acceptsTransfers: boolean;
  atSupply: boolean;
  damaged: boolean;
}
export interface InventoryWorld {
  actor(id: string): InventoryActorFacts | null;
  lineOfSight(from: Vector3, to: Vector3): boolean;
  canDrop(actorId: string, position: Vector3): boolean;
  canDeploy(actorId: string, kind: InventoryEffectKind): boolean;
  captureLocked(itemId: string): boolean;
  targets(actorId: string, kind: InventoryEffectKind): readonly string[];
}
