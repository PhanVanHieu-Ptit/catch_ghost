import { diffState } from '@da-hanh/game-core';
import type { MatchState, RoomDelta, RoomKeyframe } from '@da-hanh/shared';

/** Party objectives/custody remain global; high-frequency spatial entities have distance interest. */
export function interestedState(state: MatchState, actor: string): MatchState {
  const world = state.world,
    me = world?.players[state.cooperation?.members[actor]?.spectating ?? actor];
  if (!world || !me) return state;
  const visible = (p: { x: number; z: number }) =>
    Math.hypot(p.x - me.position.x, p.z - me.position.z) <= state.network.interestRadius;
  return {
    ...state,
    world: {
      ...world,
      ghostEffects: world.ghostEffects.filter((e) => visible(e.position)),
      ghostEvents: world.ghostEvents.filter(
        (e) => !!world.ghosts[e.ghostId] && visible(world.ghosts[e.ghostId]!.position),
      ),
      artifacts: Object.fromEntries(
        Object.entries(world.artifacts).filter(([, a]) => a.owner === actor || visible(a.position)),
      ),
      ghosts: Object.fromEntries(
        Object.entries(world.ghosts).filter(([, g]) => visible(g.position)),
      ),
      doors: Object.fromEntries(Object.entries(world.doors).filter(([, d]) => visible(d.position))),
    },
  };
}
export class ReplicationStream {
  private previous: MatchState | null = null;
  private sequence = 0;
  private keyframeAt = -Infinity;
  reset(): void {
    this.previous = null;
  }
  next(
    state: MatchState,
    actor: string,
    time: number,
  ): { type: 'room-keyframe'; payload: RoomKeyframe } | { type: 'room-delta'; payload: RoomDelta } {
    const current = interestedState(state, actor);
    const base = this.sequence++;
    const patches = this.previous ? diffState(this.previous, current) : [];
    const delta: RoomDelta = { roomId: state.id, sequence: this.sequence, base, patches };
    const full =
      !this.previous ||
      time - this.keyframeAt >= state.network.keyframeSeconds ||
      JSON.stringify(delta).length >= JSON.stringify(current).length;
    this.previous = current;
    if (full) {
      this.keyframeAt = time;
      return { type: 'room-keyframe', payload: { sequence: this.sequence, state: current } };
    }
    return { type: 'room-delta', payload: delta };
  }
}
