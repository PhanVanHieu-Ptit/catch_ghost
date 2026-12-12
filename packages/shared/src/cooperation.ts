import type { CharacterRoleId } from './characters.js';
import type { Vector3 } from './index.js';

export const teamPings = ['here', 'danger', 'artifact', 'capture', 'extraction', 'help'] as const;
export const quickMessages = [
  'yes',
  'no',
  'thanks',
  'follow',
  'wait',
  'help',
  'ready',
  'return',
] as const;
export const teamEmotes = ['wave', 'bow', 'cheer'] as const;
export type TeamAction =
  | { readonly type: 'captureSolo' }
  | { readonly type: 'ping'; readonly kind: (typeof teamPings)[number] }
  | { readonly type: 'chat'; readonly message: (typeof quickMessages)[number] }
  | { readonly type: 'emote'; readonly emote: (typeof teamEmotes)[number] }
  | { readonly type: 'spectate'; readonly targetId: string | null }
  | { readonly type: 'ability'; readonly targetId: string };
export interface TeamCommand {
  readonly roomId: string;
  readonly sequence: number;
  readonly action: TeamAction;
}
export interface TeamReceipt {
  readonly sequence: number;
  readonly ok: boolean;
  readonly error: 'invalid' | 'phase' | 'actor' | 'cooldown' | 'position' | 'conditions' | null;
}
export interface TeamSignal {
  readonly id: string;
  readonly actorId: string;
  readonly type: 'ping' | 'chat' | 'emote';
  readonly key: string;
  readonly nodeId: string;
  readonly position: Vector3;
  readonly expiresAt: number;
}
export interface TeamSurprise {
  readonly id: string;
  readonly kind: 'illusion' | 'appearance' | 'lantern';
  readonly actorId: string;
  readonly nodeId: string;
  readonly position: Vector3;
  readonly expiresAt: number;
}
export interface CooperativeSnapshot {
  readonly signals: readonly TeamSignal[];
  readonly surprises: readonly TeamSurprise[];
  readonly members: Readonly<
    Record<
      string,
      {
        readonly afk: boolean;
        readonly spectating: string | null;
        readonly abilityReadyAt: number;
        readonly role: CharacterRoleId;
      }
    >
  >;
}
export interface CooperativeTuning {
  readonly doorLeaseSeconds: number;
  readonly doorReopenGrace: number;
  readonly launchRetrySeconds: number;
  readonly signalCooldown: number;
  readonly signalSeconds: number;
  readonly maxSignals: number;
  readonly afkSeconds: number;
  readonly abilityCooldown: number;
  readonly abilitySeconds: number;
  readonly batteryTransfer: number;
  readonly supportBonus: number;
  readonly surpriseSeconds: number;
  readonly surpriseInterval: number;
  readonly wanderingRadius: number;
  readonly wanderingSpeed: number;
  readonly soloCarryMultiplier: number;
}
