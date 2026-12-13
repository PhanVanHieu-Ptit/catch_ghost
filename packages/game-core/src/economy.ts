import { resourceIds } from '@da-hanh/shared';
import type {
  EconomyAction,
  EconomyCatalog,
  EconomyCommand,
  EconomyError,
  EconomyOffer,
  MissionManifest,
  MissionReward,
  ResourceAmounts,
  SaveGame,
} from '@da-hanh/shared';

const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
export const zeroResources = (): ResourceAmounts => ({
  credits: 0,
  research: 0,
  fragments: 0,
  materials: 0,
});
export class EconomyFailure extends Error {
  constructor(readonly code: EconomyError) {
    super(code);
  }
}
export class CurrencyLedger {
  static apply(wallet: ResourceAmounts, delta: ResourceAmounts, max: number): ResourceAmounts {
    const next = zeroResources();
    for (const id of resourceIds) {
      const n = wallet[id] + delta[id];
      if (!Number.isSafeInteger(delta[id]) || !Number.isSafeInteger(n))
        throw new EconomyFailure('invalid');
      if (n < 0) throw new EconomyFailure('funds');
      if (n > max) throw new EconomyFailure('capacity');
      next[id] = n;
    }
    return next;
  }
}
export class ShopCatalog {
  constructor(private readonly catalog: EconomyCatalog) {}
  find(id: string): EconomyOffer {
    const o = this.catalog.shop.find((o) => o.id === id);
    if (!o) throw new EconomyFailure('invalid');
    return o;
  }
}
export class CraftingRecipes {
  constructor(private readonly catalog: EconomyCatalog) {}
  find(id: string): EconomyOffer {
    const o = this.catalog.recipes.find((o) => o.id === id);
    if (!o) throw new EconomyFailure('invalid');
    return o;
  }
}
export class UpgradeCosts {
  static next(c: EconomyCatalog, id: string, current: number): ResourceAmounts {
    const u = c.upgrades.find((u) => u.id === id);
    if (!u) throw new EconomyFailure('invalid');
    const cost = u.costs[current];
    if (!cost) throw new EconomyFailure('max');
    return cost;
  }
}
/** Authority manifests only: no client-supplied amount or reward command. */
export class RewardCalculator {
  static mission(m: MissionManifest, playerId: string, previouslyPaid: readonly string[] = []) {
    const p = m.players.find((p) => p.id === playerId);
    if (!p) throw new EconomyFailure('invalid');
    const enabled =
      !m.training &&
      m.outcome !== 'SystemAbort' &&
      m.gameMode?.definition.rewards.economy !== false;
    const extracted = enabled && p.status === 'Extracted';
    const r = m.rules;
    const artifacts = extracted
      ? m.cargo.filter((c) => c.kind === 'artifact').reduce((s, c) => s + c.value, 0) *
        (m.gameMode?.definition.rewards.artifactFactor ?? 1)
      : 0;
    const spirits = extracted ? m.cargo.filter((c) => c.kind === 'spirit').length : 0;
    const objectives =
      extracted && m.outcome === 'Success'
        ? r.contractBonus +
          (m.gameMode
            ? Math.min(
                m.gameMode.definition.rewards.waveCreditCap,
                m.gameMode.waves * m.gameMode.definition.rewards.waveCredits,
              )
            : 0) +
          Math.min(
            r.maxOptionalBonuses,
            m.objectives.filter((o) => !o.required && o.state === 'Committed').length,
          ) *
            r.optionalBonus
        : 0;
    const members = extracted ? m.returned * r.returnBonus : 0;
    const unpaid = [...new Set(p.discoveries)].sort().filter((id) => !previouslyPaid.includes(id));
    const paid =
      enabled && r.discoveryResearch > 0
        ? unpaid.slice(
            0,
            extracted ? unpaid.length : Math.floor(r.failureResearchCap / r.discoveryResearch),
          )
        : [];
    const reward: MissionReward = {
      missionId: m.missionId,
      playerId,
      credits: Math.floor(
        (artifacts + spirits * r.captureCredits + objectives + members) * m.difficulty,
      ),
      research: spirits * r.captureResearch + paid.length * r.discoveryResearch,
      breakdown: {
        artifacts,
        spirits: spirits * r.captureCredits,
        objectives,
        members,
        multiplier: m.difficulty,
      },
    };
    return { reward, paid, extracted, spirits };
  }
}
export function createSaveGame(c: EconomyCatalog): SaveGame {
  return {
    schemaVersion: 2,
    contentVersion: c.version,
    revision: 1,
    economy: {
      wallet: copy(c.starter),
      stock: {},
      upgrades: {},
      collections: [],
      display: null,
      paidDiscoveries: [],
      ledger: [
        {
          id: 'starter',
          fingerprint: 'starter',
          revision: 1,
          delta: copy(c.starter),
          reward: null,
        },
      ],
    },
  };
}
/** All work happens on a draft. Storage must atomically persist the returned aggregate. */
export class ResourceTransactions {
  constructor(readonly catalog: EconomyCatalog) {}
  private commit(
    s: SaveGame,
    id: string,
    fingerprint: string,
    delta: ResourceAmounts,
    reward: MissionReward | null = null,
  ): SaveGame {
    s.economy.wallet = CurrencyLedger.apply(s.economy.wallet, delta, this.catalog.maxBalance);
    s.revision++;
    s.economy.ledger.push({ id, fingerprint, revision: s.revision, delta, reward });
    return s;
  }
  command(original: SaveGame, cmd: EconomyCommand): SaveGame {
    if (
      !/^[a-zA-Z0-9_.:-]{1,180}$/.test(cmd.id) ||
      cmd.id.startsWith('reward:') ||
      cmd.id === 'starter' ||
      cmd.id.startsWith('migration:')
    )
      throw new EconomyFailure('invalid');
    const fingerprint = JSON.stringify(cmd.action);
    const previous = original.economy.ledger.find((e) => e.id === cmd.id);
    if (previous) {
      if (previous.fingerprint !== fingerprint) throw new EconomyFailure('duplicate');
      return original;
    }
    if (cmd.expectedRevision !== original.revision) throw new EconomyFailure('stale');
    const s = copy(original),
      a: EconomyAction = cmd.action,
      delta = zeroResources();
    switch (a.type) {
      case 'buy':
      case 'craft': {
        if (!Number.isSafeInteger(a.quantity) || a.quantity < 1 || a.quantity > 99)
          throw new EconomyFailure('invalid');
        const o =
          a.type === 'buy'
            ? new ShopCatalog(this.catalog).find(a.id)
            : new CraftingRecipes(this.catalog).find(a.id);
        for (const k of resourceIds) delta[k] = o.cost[k] ? -o.cost[k] * a.quantity : 0;
        for (const [id, n] of Object.entries(o.ingredients)) {
          if ((s.economy.stock[id] ?? 0) < n * a.quantity) throw new EconomyFailure('funds');
          s.economy.stock[id] = (s.economy.stock[id] ?? 0) - n * a.quantity;
        }
        const qty = o.quantity * a.quantity;
        if (o.output === 'materials') delta.materials += qty;
        else {
          const count = (s.economy.stock[o.output] ?? 0) + qty;
          if (count > this.catalog.maxStock) throw new EconomyFailure('capacity');
          s.economy.stock[o.output] = count;
        }
        break;
      }
      case 'upgrade': {
        const level = s.economy.upgrades[a.id] ?? 0,
          cost = UpgradeCosts.next(this.catalog, a.id, level);
        for (const k of resourceIds) delta[k] = cost[k] ? -cost[k] : 0;
        s.economy.upgrades[a.id] = level + 1;
        break;
      }
      case 'display':
        if (a.id !== null && !s.economy.collections.includes(a.id))
          throw new EconomyFailure('invalid');
        s.economy.display = a.id;
        break;
      default:
        throw new EconomyFailure('invalid');
    }
    return this.commit(s, cmd.id, fingerprint, delta);
  }
  reward(original: SaveGame, m: MissionManifest, playerId: string): SaveGame {
    const id = `reward:${m.missionId}`,
      fingerprint = JSON.stringify(m);
    const prior = original.economy.ledger.find((e) => e.id === id);
    if (prior) {
      if (prior.fingerprint !== fingerprint) throw new EconomyFailure('duplicate');
      return original;
    }
    const s = copy(original),
      result = RewardCalculator.mission(m, playerId, s.economy.paidDiscoveries);
    s.economy.paidDiscoveries.push(...result.paid);
    const delta = {
      ...zeroResources(),
      credits: result.reward.credits,
      research: result.reward.research,
    };
    if (result.extracted && m.gameMode?.definition.rewards.salvage !== false) {
      const artifacts = m.cargo.filter((c) => c.kind === 'artifact');
      delta.materials = artifacts.length * this.catalog.rewards.materialsPerArtifact;
      delta.fragments = result.spirits * this.catalog.rewards.fragmentsPerSpirit;
      for (const c of this.catalog.collections)
        if (
          artifacts.some((a) => c.cargoIds.includes(a.id)) &&
          !s.economy.collections.includes(c.id)
        )
          s.economy.collections.push(c.id);
    }
    return this.commit(s, id, fingerprint, delta, result.reward);
  }
}
