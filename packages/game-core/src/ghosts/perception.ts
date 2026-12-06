import type {
  GhostDefinition,
  GhostInstance,
  GhostObservation,
  GhostPerception,
  GhostSense,
  GhostTuning,
  GhostWorld,
} from '@da-hanh/shared';
import { ghostDistance } from './navigation.js';
const clamp = (n: number) => Math.max(0, Math.min(1, n));
/** Per-agent memory contains only perceived facts; hidden positions/flags never refresh it. */
export class PerceptionSystem {
  private readonly memories = new Map<string, Map<string, GhostObservation>>();
  constructor(
    private readonly tuning: GhostTuning,
    private readonly world: GhostWorld,
  ) {}
  sample(ghost: GhostInstance, definition: GhostDefinition, now: number): GhostPerception {
    const actors = this.world.actors(),
      s = definition.senses,
      w = this.tuning.targetWeights;
    const memory = this.memories.get(ghost.id) ?? new Map<string, GhostObservation>();
    this.memories.set(ghost.id, memory);
    const live = new Map<string, GhostObservation>();
    for (const a of actors) {
      if (!a.active || a.protected) {
        memory.delete(a.id);
        continue;
      }
      const d = ghostDistance(ghost.position, a.position),
        dx = a.position.x - ghost.position.x,
        dz = a.position.z - ghost.position.z;
      const angle =
        d < 1e-9
          ? 0
          : Math.acos(
              Math.max(
                -1,
                Math.min(1, (Math.sin(ghost.heading) * dx + Math.cos(ghost.heading) * dz) / d),
              ),
            );
      const light = clamp(a.light),
        range = s.visionRange * (0.35 + 0.65 * light);
      const inCone = angle <= (s.fieldOfView * Math.PI) / 360;
      const senses: GhostSense[] = [];
      // Distance sensing still needs LOS: proximity is never wall radar.
      if ((d <= range && inCone) || d <= s.distanceRange) {
        if (this.world.lineOfSight(ghost.position, a.position)) {
          if (d <= range && inCone) senses.push('vision');
          if (d <= s.distanceRange) senses.push('distance');
          if (light > 0) senses.push('light');
        }
      }
      if (!senses.length) continue;
      const score =
        w.distance * (1 - clamp(d / s.visionRange)) +
        w.artifact * Number(a.carryingArtifact) +
        w.resonance * Number(a.resonance);
      const observation: GhostObservation = {
        id: a.id,
        position: { ...a.position },
        roomId: a.roomId,
        at: now,
        senses,
        score,
        visible: true,
      };
      memory.set(a.id, observation);
      live.set(a.id, observation);
    }
    let stimulus: GhostPerception['stimulus'] = null;
    // Keep the last location cue until its original timestamp expires, without renewing it.
    const old = ghost.perception.stimulus;
    if (old && now - old.at <= this.tuning.memorySeconds) stimulus = old;
    for (const event of this.world.stimuli()) {
      const age = now - event.at;
      if (
        !Number.isFinite(event.at) ||
        age < 0 ||
        age > this.tuning.hearingMemory ||
        !Number.isFinite(event.radius) ||
        event.radius <= 0 ||
        !Number.isFinite(event.strength) ||
        event.strength <= 0
      )
        continue;
      const owner = event.ownerId ? actors.find((a) => a.id === event.ownerId) : null;
      if (event.ownerId && (!owner || !owner.active || owner.protected)) continue;
      let multiplier: number, sense: GhostSense;
      if (event.kind === 'noise') {
        multiplier = s.hearingMultiplier;
        sense = 'hearing';
      } else if (event.kind === 'artifact') {
        multiplier = s.artifactAttraction;
        sense = 'artifact';
      } else if (event.kind === 'anomaly') {
        multiplier = s.anomalySensitivity;
        sense = 'anomaly';
      } else {
        multiplier = s.lightSensitivity;
        sense = 'light';
        if (!this.world.lineOfSight(ghost.position, event.position)) continue;
      }
      const hops = this.world.portalHops(ghost.roomId, event.roomId);
      if (hops === null) continue;
      const radius = event.radius * multiplier * this.tuning.noiseTransmission ** hops;
      const d = ghostDistance(ghost.position, event.position);
      if (radius <= 0 || d > radius) continue;
      const score =
        clamp(event.strength) *
        multiplier *
        (1 - clamp(d / radius)) *
        (1 - clamp(age / this.tuning.hearingMemory));
      if (
        !stimulus ||
        score > stimulus.score ||
        (score === stimulus.score && event.id < stimulus.id)
      )
        stimulus = {
          id: event.id,
          position: { ...event.position },
          roomId: event.roomId,
          at: event.at,
          score,
          sense,
        };
      // Only owned noise localizes an actor, using the EVENT position, never the actor's hidden current position.
      if (sense === 'hearing' && owner && !live.has(owner.id)) {
        const previous = memory.get(owner.id);
        if (!previous || previous.at <= event.at)
          memory.set(owner.id, {
            id: owner.id,
            position: { ...event.position },
            roomId: event.roomId,
            at: event.at,
            senses: [sense],
            score:
              w.noise * (1 - clamp(age / this.tuning.hearingMemory)) +
              w.distance * (1 - clamp(d / s.visionRange)),
            visible: false,
          });
      }
    }
    for (const [id, o] of memory)
      if (
        now - o.at > this.tuning.memorySeconds ||
        !actors.some((a) => a.id === id && a.active && !a.protected)
      )
        memory.delete(id);
    const candidates = [...memory.values()]
      .map((o) => ({
        ...o,
        visible: live.has(o.id),
        score: o.score * (1 - clamp((now - o.at) / this.tuning.memorySeconds)),
      }))
      .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
    const current = candidates.find((o) => o.id === ghost.perception.target?.id),
      best = candidates[0];
    const target =
      current && best && best.score - current.score <= this.tuning.retargetMargin
        ? current
        : (best ?? null);
    return { target, stimulus };
  }
  forget(id: string): void {
    this.memories.delete(id);
  }
  dispose(): void {
    this.memories.clear();
  }
}
