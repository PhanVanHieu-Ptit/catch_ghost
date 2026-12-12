import type {
  CooperativeSnapshot,
  CooperativeTuning,
  NetworkPose,
  PlayerState,
  TeamCommand,
  TeamReceipt,
  TeamSignal,
  TeamSurprise,
} from '@da-hanh/shared';
import type { MissionSystem } from './missions.js';

export interface CooperativeWorld {
  pose(id: string): (NetworkPose & { nodeId: string }) | null;
  nearby(a: string, b: string): boolean;
}
/** Fixed-step team rules. No transport, DOM, audio recordings, or client coordinates. */
export class CooperativeSystem {
  private time = 0;
  private serial = 0;
  private nextSurprise: number;
  private signals: TeamSignal[] = [];
  private surprises: TeamSurprise[] = [];
  private readonly members = new Map<
    string,
    {
      role: PlayerState['character'];
      lastActivity: number;
      afk: boolean;
      nextSignal: number;
      abilityReadyAt: number;
      spectating: string | null;
      sequence: number;
    }
  >();
  constructor(
    private readonly mission: MissionSystem,
    roster: readonly PlayerState[],
    private readonly tuning: CooperativeTuning,
    private readonly world: CooperativeWorld,
  ) {
    this.nextSurprise = tuning.surpriseInterval;
    for (const p of roster)
      this.members.set(p.id, {
        role: p.character,
        lastActivity: 0,
        afk: false,
        nextSignal: 0,
        abilityReadyAt: 0,
        spectating: null,
        sequence: 0,
      });
  }
  activity(id: string): void {
    const m = this.members.get(id);
    if (m) {
      m.lastActivity = this.time;
      m.afk = false;
    }
  }
  command(id: string, c: TeamCommand): TeamReceipt {
    const fail = (error: TeamReceipt['error']): TeamReceipt => ({
      sequence: c.sequence,
      ok: !error,
      error,
    });
    const m = this.members.get(id),
      s = this.mission.snapshot();
    const actor = s.actors.find((a) => a.id === id),
      pose = this.world.pose(id);
    if (
      !m ||
      c.roomId !== this.mission.id ||
      !Number.isSafeInteger(c.sequence) ||
      c.sequence <= m.sequence
    )
      return fail('invalid');
    m.sequence = c.sequence;
    if (!actor?.connected || !pose) return fail('actor');
    if (s.manifest || !['Exploring', 'Extraction'].includes(s.phase)) return fail('phase');
    const a = c.action;
    if (a.type === 'spectate') {
      if (!['Lost', 'Abandoned', 'LeftBehind', 'Extracted'].includes(actor.status))
        return fail('actor');
      if (
        a.targetId !== null &&
        !s.actors.some(
          (p) => p.id === a.targetId && p.id !== id && p.connected && p.status === 'Active',
        )
      )
        return fail('conditions');
      m.spectating = a.targetId;
      return fail(null);
    }
    if (!['Active', 'Downed'].includes(actor.status)) return fail('actor');
    if (a.type === 'captureSolo') {
      if (!this.mission.releaseCaptureHelpers(id)) return fail('conditions');
    } else if (a.type === 'ability') {
      if (actor.status !== 'Active') return fail('actor');
      if (this.time < m.abilityReadyAt) return fail('cooldown');
      if (!this.world.nearby(id, a.targetId)) return fail('position');
      if (!this.mission.teamSupport(id, a.targetId, m.role, this.tuning)) return fail('conditions');
      m.abilityReadyAt = this.time + this.tuning.abilityCooldown;
    } else {
      if (a.type === 'emote' && actor.status !== 'Active') return fail('actor');
      if (this.time < m.nextSignal) return fail('cooldown');
      const key = a.type === 'ping' ? a.kind : a.type === 'chat' ? a.message : a.emote;
      // Replacing an actor's marker bounds clutter; chat and emote history remains short-lived.
      if (a.type === 'ping')
        this.signals = this.signals.filter((p) => p.actorId !== id || p.type !== 'ping');
      this.signals.push({
        id: `${this.mission.id}/team/${++this.serial}`,
        actorId: id,
        type: a.type,
        key,
        nodeId: pose.nodeId,
        position: { ...pose.position },
        expiresAt: this.time + this.tuning.signalSeconds,
      });
      this.signals = this.signals.slice(-this.tuning.maxSignals);
      m.nextSignal = this.time + this.tuning.signalCooldown;
    }
    this.activity(id);
    return fail(null);
  }
  step(dt: number): void {
    if (!Number.isFinite(dt) || dt <= 0 || dt > 0.1)
      throw new Error('Cooperation requires fixed ticks <= 100 ms');
    const s = this.mission.snapshot();
    if (s.manifest) {
      this.signals = [];
      this.surprises = [];
      for (const m of this.members.values()) m.spectating = null;
      return;
    }
    if (!['Exploring', 'Extraction'].includes(s.phase)) return;
    this.time += dt;
    this.signals = this.signals.filter((p) => p.expiresAt > this.time);
    this.surprises = this.surprises.filter((p) => p.expiresAt > this.time);
    for (const [id, m] of this.members) {
      const a = s.actors.find((p) => p.id === id);
      if (!a) continue;
      if (a.connected && !m.afk && this.time - m.lastActivity + 1e-8 >= this.tuning.afkSeconds) {
        m.afk = true;
        this.mission.releaseInteractions(id);
      }
      const eligible = s.actors.filter((p) => p.id !== id && p.connected && p.status === 'Active');
      if (['Lost', 'Abandoned', 'LeftBehind', 'Extracted'].includes(a.status)) {
        if (!eligible.some((p) => p.id === m.spectating)) m.spectating = eligible[0]?.id ?? null;
      } else m.spectating = null;
    }
    if (this.time + 1e-8 >= this.nextSurprise) {
      const eligible = s.actors.filter((p) => p.connected && p.status === 'Active');
      const index = Math.floor(this.nextSurprise / this.tuning.surpriseInterval) - 1;
      const actor = eligible[index % eligible.length];
      const pose = actor && this.world.pose(actor.id);
      if (actor && pose)
        this.surprises.push({
          id: `${this.mission.id}/surprise/${index}`,
          kind: (['illusion', 'appearance', 'lantern'] as const)[index % 3]!,
          actorId: actor.id,
          nodeId: pose.nodeId,
          position: { ...pose.position },
          expiresAt: this.time + this.tuning.surpriseSeconds,
        });
      this.nextSurprise += this.tuning.surpriseInterval;
    }
  }
  snapshot(): CooperativeSnapshot {
    // Clock is mission time in deployed play, so UI can show cooldowns and lease lifetimes.
    return {
      signals: this.signals.map((s) => ({ ...s, position: { ...s.position } })),
      surprises: this.surprises.map((s) => ({ ...s, position: { ...s.position } })),
      members: Object.fromEntries(
        [...this.members].map(([id, m]) => [
          id,
          {
            afk: m.afk,
            spectating: m.spectating,
            abilityReadyAt: m.abilityReadyAt,
            role: m.role,
          },
        ]),
      ),
    };
  }
  dispose(): void {
    this.members.clear();
    this.signals = [];
    this.surprises = [];
  }
}
