import type { MissionManifest, MissionReward } from '@da-hanh/shared';
import { RewardCalculator } from './economy.js';

/** Authority-only repository. A DB adapter must commit receipt + wallet + paid discoveries in one transaction. */
export interface MissionSettlementStore {
  settle(manifest: MissionManifest): readonly MissionReward[];
}
/** Atomic synchronous commits in one JS process; intentionally not a durable account database. */
export class MemoryMissionSettlement implements MissionSettlementStore {
  constructor(
    private readonly savedDiscoveries: (playerId: string) => readonly string[] = () => [],
  ) {}
  private receipts = new Map<string, MissionReward>();
  private paid = new Map<string, Set<string>>();
  private balances = new Map<string, { credits: number; research: number }>();
  settle(manifest: MissionManifest): readonly MissionReward[] {
    // Compute the entire transaction before replacing any records.
    const receipts = new Map(this.receipts);
    const paid = new Map([...this.paid].map(([id, codes]) => [id, new Set(codes)]));
    const balances = new Map(this.balances);
    const result = manifest.players.map((player) => {
      const key = JSON.stringify([manifest.missionId, player.id]);
      const previous = receipts.get(key);
      if (previous) return previous;
      const codes = new Set([...(paid.get(player.id) ?? []), ...this.savedDiscoveries(player.id)]);
      const { reward, paid: payable } = RewardCalculator.mission(manifest, player.id, [...codes]);
      for (const code of payable) codes.add(code);
      paid.set(player.id, codes);
      const balance = balances.get(player.id) ?? { credits: 0, research: 0 };
      balances.set(player.id, {
        credits: balance.credits + reward.credits,
        research: balance.research + reward.research,
      });
      receipts.set(key, reward);
      return reward;
    });
    this.receipts = receipts;
    this.paid = paid;
    this.balances = balances;
    return result;
  }
  balance(playerId: string): Readonly<{ credits: number; research: number }> {
    return { ...(this.balances.get(playerId) ?? { credits: 0, research: 0 }) };
  }
}
