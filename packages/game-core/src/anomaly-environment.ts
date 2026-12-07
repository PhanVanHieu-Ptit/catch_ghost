import type {
  AnomalyEvent,
  AnomalyEventType,
  AnomalySite,
  AnomalyTuning,
  AnomalyWorld,
} from '@da-hanh/shared';

/** Topological environment adapter for the lab. A 3D map adapter must additionally sweep colliders. */
export class AnomalyEnvironment implements AnomalyWorld {
  readonly actors = new Map<string, string>();
  readonly cargo = new Map<string, string>();
  readonly anchors = new Set<string>();
  readonly artifacts = new Map<string, { room: string; collected: boolean }>();
  readonly ghosts = new Map<string, { room: string; awake: boolean; captured: boolean }>();
  readonly effects = new Map<string, AnomalyEvent>();
  readonly revealed = new Set<string>();
  /** Traversal/sweep reservations supplied by the owning simulation. */
  readonly occupiedLinks = new Set<string>();
  captureBusy = false;
  ended = false;
  topologyVersion = 0;
  constructor(
    readonly site: AnomalySite,
    private readonly tuning: AnomalyTuning['effects'],
  ) {
    for (const a of site.artifacts) this.artifacts.set(a.id, { room: a.room, collected: false });
    for (const g of site.ghosts)
      this.ghosts.set(g.id, { room: g.room, awake: false, captured: false });
    if (!this.reachable(this.site.extraction, this.links()).everyRequired)
      throw new Error('Unsolvable anomaly site');
  }
  has(type: AnomalyEventType, target: string): boolean {
    return [...this.effects.values()].some((e) => e.type === type && e.target === target);
  }
  links(
    extra?: { type: AnomalyEventType; target: string },
    omit?: string,
  ): { id: string; from: string; to: string }[] {
    const effects = [...this.effects.values()].filter((e) => e.id !== omit);
    if (extra) effects.push({ ...extra, id: 'preview', phase: 'active', startsAt: 0, endsAt: 0 });
    return this.site.links.flatMap((link) => {
      if (effects.some((e) => e.type === 'doorClose' && e.target === link.id)) return [];
      if (
        link.kind === 'secret' &&
        !this.revealed.has(link.id) &&
        !effects.some((e) => e.type === 'secretOpen' && e.target === link.id)
      )
        return [];
      const shift = effects.some((e) => e.type === 'corridorShift' && e.target === link.id);
      return [{ id: link.id, from: link.from, to: shift ? link.alternative! : link.to }];
    });
  }
  private reachable(
    from: string,
    links: readonly { from: string; to: string }[],
  ): { rooms: Set<string>; everyRequired: boolean } {
    const rooms = new Set([from]);
    for (let previous = -1; previous !== rooms.size;) {
      previous = rooms.size;
      for (const e of links) {
        if (rooms.has(e.from)) rooms.add(e.to);
        if (rooms.has(e.to)) rooms.add(e.from);
      }
    }
    const required = [
      this.site.extraction,
      ...this.site.rooms.filter((r) => r.mandatory).map((r) => r.id),
      ...this.actors.values(),
      ...this.cargo.values(),
      ...this.anchors,
      ...[...this.artifacts.values()].filter((a) => !a.collected).map((a) => a.room),
      ...[...this.ghosts.values()].filter((g) => !g.captured).map((g) => g.room),
    ];
    return { rooms, everyRequired: required.every((r) => rooms.has(r)) };
  }
  targets(type: AnomalyEventType): readonly string[] {
    switch (type) {
      case 'doorClose':
        return this.site.links.filter((e) => e.kind === 'door').map((e) => e.id);
      case 'corridorShift':
        return this.site.links.filter((e) => e.kind === 'corridor').map((e) => e.id);
      case 'secretOpen':
        return this.site.links
          .filter((e) => e.kind === 'secret' && !this.revealed.has(e.id))
          .map((e) => e.id);
      case 'artifactAwaken':
        return [...this.artifacts].filter(([, a]) => !a.collected).map(([id]) => id);
      case 'ghostBehavior':
        return [...this.ghosts].filter(([, g]) => g.awake && !g.captured).map(([id]) => id);
      default:
        return this.site.rooms.filter((r) => !r.secret).map((r) => r.id);
    }
  }
  private clear(linkId: string): boolean {
    const link = this.site.links.find((e) => e.id === linkId);
    if (!link || this.occupiedLinks.has(linkId)) return false;
    const affected = [link.from, link.to, ...(link.alternative ? [link.alternative] : [])];
    return ![
      ...this.actors.values(),
      ...this.cargo.values(),
      ...this.anchors,
      ...[...this.artifacts.values()].filter((a) => !a.collected).map((a) => a.room),
    ].some((room) => affected.includes(room));
  }
  safe(type: AnomalyEventType, target: string): boolean {
    if (
      this.ended ||
      !this.targets(type).includes(target) ||
      [...this.effects.values()].some((e) => e.target === target)
    )
      return false;
    if (this.captureBusy && (type === 'deviceNoise' || type === 'ghostBehavior')) return false;
    if (type === 'doorClose' || type === 'corridorShift')
      return (
        this.clear(target) &&
        this.reachable(this.site.extraction, this.links({ type, target })).everyRequired
      );
    return true;
  }
  apply(event: Readonly<AnomalyEvent>): boolean {
    if (!this.safe(event.type, event.target)) return false;
    this.effects.set(event.id, { ...event, phase: 'active' });
    if (event.type === 'secretOpen') this.revealed.add(event.target);
    if (['doorClose', 'corridorShift', 'secretOpen'].includes(event.type)) this.topologyVersion++;
    return true;
  }
  release(event: Readonly<AnomalyEvent>): boolean {
    if (!this.effects.has(event.id)) return true;
    if (
      event.type === 'corridorShift' &&
      (!this.clear(event.target) ||
        !this.reachable(this.site.extraction, this.links(undefined, event.id)).everyRequired)
    )
      return false;
    this.effects.delete(event.id);
    if (event.type === 'doorClose' || event.type === 'corridorShift') this.topologyVersion++;
    // Secret routes latch open: never close on an explorer or strand optional loot.
    return true;
  }
  move(actor: string, room: string): boolean {
    const current = this.actors.get(actor);
    if (
      this.ended ||
      !current ||
      !this.links().some(
        (e) => (e.from === current && e.to === room) || (e.to === current && e.from === room),
      )
    )
      return false;
    this.actors.set(actor, room);
    return true;
  }
  lightAt(room: string): number {
    return this.has('powerOutage', room) ? this.tuning.outageLight : 1;
  }
  scan(room: string): readonly string[] | null {
    if (this.has('deviceNoise', room)) return null;
    return [...this.artifacts].filter(([, a]) => a.room === room && !a.collected).map(([id]) => id);
  }
  artifactWeight(id: string): number {
    return (
      (this.site.artifacts.find((a) => a.id === id)?.weight ?? 0) *
      (this.has('artifactAwaken', id) ? this.tuning.awakenedLoad : 1)
    );
  }
  hearing(id: string): number {
    return this.has('ghostBehavior', id) ? this.tuning.ghostHearing : 1;
  }
  endCycle(): void {
    this.ended = true;
  }
  dispose(): void {
    this.effects.clear();
    this.actors.clear();
    this.cargo.clear();
    this.anchors.clear();
    this.occupiedLinks.clear();
  }
}
