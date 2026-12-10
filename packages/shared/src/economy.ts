import type { MissionReward } from './missions.js';

export const resourceIds = ['credits', 'research', 'fragments', 'materials'] as const;
export type ResourceId = (typeof resourceIds)[number];
export type ResourceAmounts = Record<ResourceId, number>;
export interface EconomyOffer {
  id: string;
  name: string;
  cost: ResourceAmounts;
  ingredients: Record<string, number>;
  output: string;
  quantity: number;
}
export interface EconomyCatalog {
  version: string;
  maxBalance: number;
  maxStock: number;
  starter: ResourceAmounts;
  rewards: { materialsPerArtifact: number; fragmentsPerSpirit: number };
  shop: EconomyOffer[];
  recipes: EconomyOffer[];
  upgrades: { id: string; name: string; costs: ResourceAmounts[] }[];
  collections: { id: string; name: string; cargoIds: string[] }[];
  strings: Record<'vi' | 'en', Record<string, string>>;
}
export type EconomyAction =
  | { type: 'buy' | 'craft'; id: string; quantity: number }
  | { type: 'upgrade'; id: string }
  | { type: 'display'; id: string | null };
export interface EconomyCommand {
  id: string;
  expectedRevision: number;
  action: EconomyAction;
}
export interface LedgerEntry {
  id: string;
  fingerprint: string;
  revision: number;
  delta: ResourceAmounts;
  reward: MissionReward | null;
}
export interface EconomyState {
  wallet: ResourceAmounts;
  stock: Record<string, number>;
  upgrades: Record<string, number>;
  collections: string[];
  display: string | null;
  paidDiscoveries: string[];
  ledger: LedgerEntry[];
}
export interface SaveGame {
  schemaVersion: 2;
  contentVersion: string;
  revision: number;
  economy: EconomyState;
}
export type EconomyError =
  | 'invalid'
  | 'funds'
  | 'capacity'
  | 'max'
  | 'stale'
  | 'duplicate'
  | 'locked'
  | 'storage'
  | 'corrupt';
