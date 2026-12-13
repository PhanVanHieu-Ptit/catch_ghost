import {
  characterRoles,
  type CharacterAction,
  type CharacterCatalog,
  type CharacterEffect,
  type CharacterError,
  type CharacterProfile,
  type CharacterRequirement,
  type CharacterRewardContext,
  type CharacterRole,
  type CharacterRoleId,
  type MissionManifest,
  type MissionReward,
} from '@da-hanh/shared';

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
function freeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    Object.freeze(value);
    for (const v of Object.values(value)) freeze(v);
  }
  return value;
}
export function curveIndex(xp: number, thresholds: readonly number[]): number {
  let index = 0;
  for (let i = 1; i < thresholds.length; i++) if (xp >= thresholds[i]!) index = i;
  return index;
}
export function characterLevel(c: CharacterCatalog, p: CharacterProfile): number {
  return curveIndex(p.xp, c.levelXp) + 1;
}
export function characterMastery(
  c: CharacterCatalog,
  p: CharacterProfile,
  role: CharacterRoleId,
): number {
  return curveIndex(p.mastery[role], c.masteryXp);
}
export function researchRank(c: CharacterCatalog, p: CharacterProfile): number {
  return curveIndex(
    p.research,
    c.researchRanks.map((r) => r.threshold),
  );
}
export function meetsCharacterRequirement(
  c: CharacterCatalog,
  p: CharacterProfile,
  role: CharacterRoleId,
  u: CharacterRequirement,
): boolean {
  return (
    characterLevel(c, p) >= u.level &&
    researchRank(c, p) >= u.researchRank &&
    characterMastery(c, p, role) >= u.mastery &&
    (!u.achievement || p.achievements.includes(u.achievement))
  );
}
export function spentSkillPoints(c: CharacterCatalog, p: CharacterProfile): number {
  return c.roles
    .flatMap((r) => r.skills)
    .reduce(
      (sum, s) =>
        sum + s.costs.slice(0, p.skills[s.id] ?? 0).reduce((v, cost) => v + cost.points, 0),
      0,
    );
}
export function availableSkillPoints(c: CharacterCatalog, p: CharacterProfile): number {
  return (characterLevel(c, p) - 1) * c.pointsPerLevel - spentSkillPoints(c, p);
}
export function characterReduction(
  c: CharacterCatalog,
  p: CharacterProfile,
  effect: CharacterEffect,
  roleId = p.selectedRole,
): number {
  const role = c.roles.find((r) => r.id === roleId)!;
  const passive = role.passive.effect === effect ? role.passive.reduction : 0;
  return Math.min(
    c.powerCap,
    passive +
      role.skills
        .filter((s) => s.effect === effect)
        .reduce((sum, s) => sum + (s.values[(p.skills[s.id] ?? 0) - 1] ?? 0), 0),
  );
}
export function skillUpgradeError(
  c: CharacterCatalog,
  p: CharacterProfile,
  skillId: string,
): CharacterError | null {
  const role = c.roles.find((r) => r.id === p.selectedRole)!;
  const skill = role.skills.find((s) => s.id === skillId);
  if (!skill) return 'invalid';
  const rank = p.skills[skillId] ?? 0;
  if (rank >= skill.values.length) return 'max';
  if (!meetsCharacterRequirement(c, p, role.id, skill.unlock)) return 'locked';
  if (skill.requires && !p.skills[skill.requires]) return 'prerequisite';
  const cost = skill.costs[rank]!;
  if (availableSkillPoints(c, p) < cost.points) return 'points';
  if (p.credits < cost.credits) return 'funds';
  return null;
}
export function respecQuote(
  c: CharacterCatalog,
  p: CharacterProfile,
  roleId: CharacterRoleId,
): { refund: number; fee: number; points: number } {
  const costs = c.roles
    .find((r) => r.id === roleId)!
    .skills.flatMap((s) => s.costs.slice(0, p.skills[s.id] ?? 0));
  return {
    refund: Math.floor(costs.reduce((sum, cost) => sum + cost.credits, 0) * c.respec.refundRatio),
    fee: c.respec.credits,
    points: costs.reduce((sum, cost) => sum + cost.points, 0),
  };
}
export function createCharacterProfile(c: CharacterCatalog): CharacterProfile {
  return {
    schemaVersion: 1,
    configVersion: c.version,
    revision: 0,
    selectedRole: 'scout',
    xp: 0,
    research: 0,
    credits: 0,
    mastery: { scout: 0, technician: 0, researcher: 0, carrier: 0 },
    skills: {},
    cosmetics: Object.fromEntries(c.roles.map((r) => [r.id, r.cosmetics[0]!.id])) as Record<
      CharacterRoleId,
      string
    >,
    achievements: [],
    counters: { successes: 0, extractions: 0, discoveries: 0, roles: [] },
    settledMissions: [],
    paidDiscoveries: [],
  };
}
/** In-process authority; UI only submits intents, never balances, XP or mission facts. */
export class CharacterProgression {
  readonly catalog: CharacterCatalog;
  private state: CharacterProfile;
  constructor(catalog: CharacterCatalog) {
    this.catalog = freeze(clone(catalog));
    this.state = createCharacterProfile(this.catalog);
  }
  snapshot(): CharacterProfile {
    return clone(this.state);
  }
  role(): CharacterRole {
    return this.catalog.roles.find((r) => r.id === this.state.selectedRole)!;
  }
  /** The storage adapter must first validate the untrusted shape. Restore is atomic. */
  restore(profile: CharacterProfile): void {
    const c = this.catalog,
      p = clone(profile);
    const unique = (v: readonly string[]) => new Set(v).size === v.length;
    const validInteger = (v: number) => Number.isSafeInteger(v) && v >= 0;
    if (
      p.schemaVersion !== 1 ||
      p.configVersion !== c.version ||
      !characterRoles.includes(p.selectedRole) ||
      ![
        p.revision,
        p.xp,
        p.research,
        p.credits,
        ...Object.values(p.mastery),
        p.counters.successes,
        p.counters.extractions,
        p.counters.discoveries,
      ].every(validInteger) ||
      !unique(p.paidDiscoveries) ||
      !unique(p.settledMissions) ||
      !unique(p.achievements) ||
      !unique(p.counters.roles) ||
      p.achievements.some((id) => !c.achievements.some((a) => a.id === id))
    )
      throw new Error('Invalid character save');
    for (const [id, rank] of Object.entries(p.skills)) {
      const r = c.roles.find((r) => r.skills.some((s) => s.id === id)),
        s = r?.skills.find((s) => s.id === id);
      if (
        !s ||
        !r ||
        !Number.isSafeInteger(rank) ||
        rank < 1 ||
        rank > s.values.length ||
        (s.requires && !p.skills[s.requires]) ||
        !meetsCharacterRequirement(c, p, r.id, s.unlock)
      )
        throw new Error('Invalid skill save');
    }
    if (availableSkillPoints(c, p) < 0) throw new Error('Overspent skill save');
    for (const role of c.roles) {
      const skin = role.cosmetics.find((v) => v.id === p.cosmetics[role.id]);
      if (!skin || !meetsCharacterRequirement(c, p, role.id, skin.unlock))
        throw new Error('Invalid cosmetic save');
    }
    this.state = p;
  }
  command(action: CharacterAction, editable = true): CharacterError | null {
    if (!editable) return 'phase';
    const c = this.catalog,
      p = clone(this.state),
      role = c.roles.find((r) => r.id === p.selectedRole)!;
    if (action.type === 'selectRole') {
      const next = c.roles.find((r) => r.id === action.roleId);
      if (!next) return 'invalid';
      if (!meetsCharacterRequirement(c, p, next.id, next.unlock)) return 'locked';
      p.selectedRole = next.id;
    } else if (action.type === 'upgradeSkill') {
      const error = skillUpgradeError(c, p, action.skillId);
      if (error) return error;
      const s = role.skills.find((s) => s.id === action.skillId)!,
        rank = p.skills[s.id] ?? 0;
      p.credits -= s.costs[rank]!.credits;
      p.skills[s.id] = rank + 1;
    } else if (action.type === 'respec') {
      if (action.roleId !== role.id) return 'invalid';
      const quote = respecQuote(c, p, role.id);
      if (!quote.points) return 'invalid';
      if (p.credits + quote.refund < quote.fee) return 'funds';
      p.credits += quote.refund - quote.fee;
      for (const s of role.skills) delete p.skills[s.id];
    } else if (action.type === 'equipCosmetic') {
      const skin = role.cosmetics.find((s) => s.id === action.cosmeticId);
      if (!skin) return 'invalid';
      if (!meetsCharacterRequirement(c, p, role.id, skin.unlock)) return 'locked';
      p.cosmetics[role.id] = skin.id;
    } else return 'invalid';
    p.revision++;
    this.state = p;
    return null;
  }
  /** Only the mission authority supplies this context after committed settlement. */
  grant(context: CharacterRewardContext): void {
    if (this.state.settledMissions.includes(context.missionId)) return;
    if (
      ![context.credits, context.research, context.optionalCount].every(
        (n) => Number.isSafeInteger(n) && n >= 0,
      )
    )
      throw new Error('Invalid progression reward');
    const c = this.catalog,
      p = clone(this.state),
      enabled = !context.training && context.outcome !== 'SystemAbort';
    if (enabled) {
      const extracted = context.status === 'Extracted';
      const success = context.outcome === 'Success';
      const xp = extracted
        ? Math.min(
            c.rewards.maxXpPerMission,
            success
              ? c.rewards.successXp +
                  Math.min(context.optionalCount, c.rewards.maxOptional) * c.rewards.optionalXp
              : c.rewards.withdrawalXp,
          )
        : 0;
      p.xp += xp;
      p.mastery[context.roleId] += Math.floor(xp * c.rewards.masteryRatio);
      p.credits += context.credits;
      p.research += context.research;
      const newCodes = context.discoveries.filter(
        (id, i, codes) => !p.paidDiscoveries.includes(id) && codes.indexOf(id) === i,
      );
      p.paidDiscoveries.push(...newCodes);
      p.counters.discoveries += newCodes.length;
      if (extracted) {
        p.counters.extractions++;
        if (success) {
          p.counters.successes++;
          if (!p.counters.roles.includes(context.roleId)) p.counters.roles.push(context.roleId);
        }
      }
      for (const a of c.achievements) {
        const count = a.metric === 'roleDiversity' ? p.counters.roles.length : p.counters[a.metric];
        if (count >= a.target && !p.achievements.includes(a.id)) p.achievements.push(a.id);
      }
    }
    p.settledMissions.push(context.missionId);
    p.revision++;
    if (![p.xp, p.research, p.credits, ...Object.values(p.mastery)].every(Number.isSafeInteger))
      throw new Error('Progression overflow');
    this.state = p;
  }
}
/** Session IDs only, until real account authentication is implemented. Never imports a browser profile online. */
export class CharacterAuthority {
  private readonly profiles = new Map<string, CharacterProgression>();
  readonly catalog: CharacterCatalog;
  constructor(catalog: CharacterCatalog) {
    this.catalog = freeze(clone(catalog));
  }
  player(id: string): CharacterProgression {
    let player = this.profiles.get(id);
    if (!player) {
      player = new CharacterProgression(this.catalog);
      this.profiles.set(id, player);
    }
    return player;
  }
  settle(
    manifest: MissionManifest,
    rewards: readonly MissionReward[],
    roles: ReadonlyMap<string, CharacterRoleId>,
  ): void {
    // Stage every profile before committing any, so malformed rewards cannot partially grant a roster.
    const drafts = new Map<string, CharacterProfile>();
    for (const reward of rewards) {
      const actor = manifest.players.find((a) => a.id === reward.playerId);
      if (!actor) throw new Error('Unknown progression recipient');
      const live = this.player(actor.id),
        draft = new CharacterProgression(this.catalog);
      draft.restore(live.snapshot());
      const spirits =
        actor.status === 'Extracted' ? manifest.cargo.filter((c) => c.kind === 'spirit').length : 0;
      draft.grant({
        missionId: manifest.missionId,
        training: manifest.training || manifest.gameMode?.definition.rewards.progression === false,
        outcome: manifest.outcome,
        status: actor.status,
        optionalCount: manifest.objectives.filter((o) => !o.required && o.state === 'Committed')
          .length,
        credits: reward.credits,
        research: reward.research,
        discoveries: [...new Set(actor.discoveries)]
          .sort()
          .filter((code) => !live.snapshot().paidDiscoveries.includes(code))
          .slice(
            0,
            Math.max(
              0,
              Math.floor(
                (reward.research - spirits * manifest.rules.captureResearch) /
                  manifest.rules.discoveryResearch,
              ),
            ),
          ),
        roleId: roles.get(actor.id) ?? 'scout',
      });
      drafts.set(actor.id, draft.snapshot());
    }
    for (const [id, profile] of drafts) this.player(id).restore(profile);
  }
}
