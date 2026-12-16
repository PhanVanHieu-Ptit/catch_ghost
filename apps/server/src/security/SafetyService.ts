import type { CommunicationSettings, SafetyCommand, SafetyState } from '@da-hanh/protocol';
import { multiplayerTuning, type MultiplayerTuning } from '@da-hanh/content';

interface Preferences {
  settings: CommunicationSettings;
  muted: Set<string>;
  blocked: Set<string>;
  expiresAt: number;
}
/** Guest-only safety storage: expires with the signed session; no names, DOB, IP or free text. */
export class SafetyService {
  constructor(private readonly tuning: MultiplayerTuning['safety'] = multiplayerTuning.safety) {}
  private pruneAt = 0;
  private readonly preferences = new Map<string, Preferences>();
  private readonly reports: {
    room: string;
    reporter: string;
    target: string;
    reason: string;
    at: number;
  }[] = [];
  prune(force = false): void {
    const now = Date.now();
    if (!force && now < this.pruneAt) return;
    this.pruneAt = now + 60000;
    for (const [id, p] of this.preferences) if (p.expiresAt <= now) this.preferences.delete(id);
    while (
      this.reports[0] &&
      now - this.reports[0].at >= this.tuning.reportRetentionDays * 86400000
    )
      this.reports.shift();
  }
  register(id: string, expiresAt: number): void {
    this.prune();
    if (this.preferences.has(id)) return;
    if (this.preferences.size >= this.tuning.maxSessions)
      throw new Error('Session capacity reached');
    this.preferences.set(id, {
      settings: {
        communication: this.tuning.communicationDefault,
        discoverable: this.tuning.discoverableDefault,
      },
      muted: new Set(),
      blocked: new Set(),
      expiresAt,
    });
  }
  settings(id: string): CommunicationSettings {
    this.prune();
    const p = this.preferences.get(id);
    return p && p.expiresAt > Date.now()
      ? p.settings
      : { communication: 'off', discoverable: false };
  }
  conflicts(a: string, b: string): boolean {
    this.prune();
    return !!(this.preferences.get(a)?.blocked.has(b) || this.preferences.get(b)?.blocked.has(a));
  }
  receives(receiver: string, sender: string): boolean {
    return (
      this.settings(receiver).communication === 'preset' &&
      this.settings(sender).communication === 'preset' &&
      !this.conflicts(receiver, sender) &&
      !this.preferences.get(receiver)?.muted.has(sender)
    );
  }
  update(id: string, action: SafetyCommand['action'], target?: string, room?: string): boolean {
    this.prune();
    const p = this.preferences.get(id);
    if (!p) return false;
    if (action.type === 'clearBlocks') {
      p.blocked.clear();
      return true;
    }
    if (action.type === 'settings') {
      p.settings = { ...action.settings };
      return true;
    }
    if (!target || target === id) return false;
    if (action.type === 'mute' || action.type === 'block') {
      const set = action.type === 'mute' ? p.muted : p.blocked;
      if (action.enabled && set.size >= this.tuning.maxRelations) return false;
      if (action.enabled) set.add(target);
      else set.delete(target);
      return true;
    }
    if (action.type === 'report' && room) {
      if (
        this.reports.some(
          (r) =>
            r.room === room &&
            r.reporter === id &&
            r.target === target &&
            r.reason === action.reason,
        )
      )
        return true;
      if (
        this.reports.length >= this.tuning.maxReports ||
        this.reports.filter((r) => r.reporter === id && Date.now() - r.at < 60000).length >=
          this.tuning.reportsPerMinute
      )
        return false;
      this.reports.push({ room, reporter: id, target, reason: action.reason, at: Date.now() });
      return true;
    }
    return false;
  }
  view(id: string, roster: Map<string, string>, room: string, host: boolean): SafetyState {
    this.prune();
    const p = this.preferences.get(id);
    const actors = (ids: Set<string> | undefined) =>
      [...roster].filter(([, identity]) => ids?.has(identity)).map(([actor]) => actor);
    return {
      settings: { ...this.settings(id) },
      muted: actors(p?.muted),
      blocked: actors(p?.blocked),
      reports: host
        ? this.reports
            .filter(
              (r) =>
                r.room === room && Date.now() - r.at < this.tuning.reportRetentionDays * 86400000,
            )
            .flatMap((r) => {
              const targetId = [...roster].find(([, identity]) => identity === r.target)?.[0];
              return targetId ? [{ targetId, reason: r.reason }] : [];
            })
        : [],
    };
  }
  clear(): void {
    this.preferences.clear();
    this.reports.length = 0;
  }
}
