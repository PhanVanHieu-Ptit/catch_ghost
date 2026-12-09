import type { MissionOutcome, MissionPlayerStatus } from './missions.js';

export const characterRoles = ['scout', 'technician', 'researcher', 'carrier'] as const;
export type CharacterRoleId = (typeof characterRoles)[number];
export type CharacterEffect = 'travel' | 'drain' | 'research' | 'deposit' | 'cooldown' | 'duration';
export interface CharacterRequirement {
  readonly level: number;
  readonly researchRank: number;
  readonly mastery: number;
  readonly achievement: string | null;
}
export interface CharacterRole {
  readonly id: CharacterRoleId;
  readonly name: string;
  readonly description: string;
  readonly stats: {
    readonly batteryCapacity: number;
    readonly travelMultiplier: number;
    readonly researchMultiplier: number;
    readonly depositMultiplier: number;
  };
  readonly passive: {
    readonly name: string;
    readonly description: string;
    readonly effect: CharacterEffect;
    readonly reduction: number;
  };
  readonly active: {
    readonly name: string;
    readonly description: string;
    readonly kind: 'trail' | 'battery' | 'focus' | 'steady';
    readonly durationSeconds: number;
    readonly cooldownSeconds: number;
    readonly power: number;
  };
  readonly equipment: readonly string[];
  readonly unlock: CharacterRequirement;
  readonly skills: readonly {
    readonly id: string;
    readonly name: string;
    readonly description: string;
    readonly effect: CharacterEffect;
    readonly values: readonly number[];
    readonly costs: readonly { readonly credits: number; readonly points: number }[];
    readonly requires: string | null;
    readonly unlock: CharacterRequirement;
  }[];
  readonly cosmetics: readonly {
    readonly id: string;
    readonly name: string;
    readonly color: string;
    readonly unlock: CharacterRequirement;
  }[];
}
export interface CharacterCatalog {
  readonly version: string;
  readonly powerCap: number;
  readonly levelXp: readonly number[];
  readonly masteryXp: readonly number[];
  readonly researchRanks: readonly { readonly threshold: number; readonly name: string }[];
  readonly pointsPerLevel: number;
  readonly respec: { readonly credits: number; readonly refundRatio: number };
  readonly rewards: {
    readonly successXp: number;
    readonly withdrawalXp: number;
    readonly optionalXp: number;
    readonly maxOptional: number;
    readonly masteryRatio: number;
    readonly maxXpPerMission: number;
  };
  readonly achievements: readonly {
    readonly id: string;
    readonly name: string;
    readonly description: string;
    readonly metric: 'successes' | 'extractions' | 'discoveries' | 'roleDiversity';
    readonly target: number;
  }[];
  readonly roles: readonly CharacterRole[];
  readonly strings: Readonly<Record<'vi' | 'en', Readonly<Record<string, string>>>>;
}
export interface CharacterProfile {
  schemaVersion: 1;
  configVersion: string;
  revision: number;
  selectedRole: CharacterRoleId;
  xp: number;
  research: number;
  credits: number;
  mastery: Record<CharacterRoleId, number>;
  skills: Record<string, number>;
  cosmetics: Record<CharacterRoleId, string>;
  achievements: string[];
  counters: {
    successes: number;
    extractions: number;
    discoveries: number;
    roles: CharacterRoleId[];
  };
  settledMissions: string[];
  paidDiscoveries: string[];
}
export type CharacterAction =
  | { readonly type: 'selectRole'; readonly roleId: CharacterRoleId }
  | { readonly type: 'upgradeSkill'; readonly skillId: string }
  | { readonly type: 'respec'; readonly roleId: CharacterRoleId }
  | { readonly type: 'equipCosmetic'; readonly cosmeticId: string };
export type CharacterError =
  'locked' | 'prerequisite' | 'funds' | 'points' | 'max' | 'invalid' | 'phase';
export interface CharacterRuntime {
  roleId: CharacterRoleId;
  activeUntil: number;
  readyAt: number;
  trail: string[];
}
export interface CharacterRewardContext {
  readonly missionId: string;
  readonly training: boolean;
  readonly outcome: MissionOutcome;
  readonly status: MissionPlayerStatus;
  readonly optionalCount: number;
  readonly credits: number;
  readonly research: number;
  readonly discoveries: readonly string[];
  readonly roleId: CharacterRoleId;
}
