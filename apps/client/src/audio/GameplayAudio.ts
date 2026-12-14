import type {
  CaptureSnapshot,
  GhostEvent,
  MissionSnapshot,
  NetworkWorld,
  Vector3,
} from '@da-hanh/shared';
import type { AudioManager } from '../rendering/AudioManager.js';

/** Presentation consumes authority facts; it never supplies simulation noise, hits or rewards. */
export class GameplayAudio {
  private seen = new Set<string>();
  private mission: MissionSnapshot | undefined;
  private capture: CaptureSnapshot | undefined;
  private world: NetworkWorld | undefined;
  private nextStep = new Map<string, number>();
  constructor(readonly audio: AudioManager) {}
  ghosts(
    events: readonly GhostEvent[],
    positions: ReadonlyMap<string, Vector3>,
    now: number,
  ): void {
    for (const event of events) {
      if (this.seen.has(event.id)) continue;
      this.seen.add(event.id);
      if (now - event.at > 0.8 || event.at > now) continue;
      const position = positions.get(event.ghostId);
      // No positional event or caption from an entity outside this client's interest snapshot.
      if (!position) continue;
      const options = { position, priority: 3 };
      if (event.type === 'warning')
        this.audio.play(event.reason === 'windup' ? 'windup' : 'alert', options);
      else if (event.type === 'transition' && event.state === 'Chase')
        this.audio.play('chase', options);
      else if (event.type === 'captured') this.audio.play('capture', options);
      else if (event.type === 'hit') this.audio.play('blocked', options);
    }
    if (this.seen.size > 256) this.seen = new Set([...this.seen].slice(-128));
  }
  captureSnapshot(snapshot: CaptureSnapshot): void {
    const previous = this.capture;
    this.capture = snapshot;
    if (!previous || snapshot.attempt !== previous.attempt) return;
    if (snapshot.result?.outcome === 'captured' && previous.result?.outcome !== 'captured')
      this.audio.play('capture');
    else if (snapshot.progress.stage !== previous.progress.stage) this.audio.play('equipment');
    else if (snapshot.feedback === 'incorrect' && previous.feedback !== 'incorrect')
      this.audio.play('blocked');
    if (
      snapshot.progress.challenge === 'rhythm' &&
      snapshot.nextBeatAt !== null &&
      snapshot.time >= snapshot.nextBeatAt - snapshot.rules.beatWindow &&
      (previous.nextBeatAt !== snapshot.nextBeatAt ||
        previous.time < snapshot.nextBeatAt - snapshot.rules.beatWindow)
    )
      this.audio.play('equipment', { caption: false });
  }
  missionSnapshot(snapshot: MissionSnapshot, actorId: string): void {
    const previous = this.mission;
    this.mission = snapshot;
    this.captureSnapshot(snapshot.capture);
    this.updateMusic();
    if (!previous || previous.id !== snapshot.id) return;
    if (
      (snapshot.phase === 'Extraction' && previous.phase !== 'Extraction') ||
      (snapshot.launch && !previous.launch)
    )
      this.audio.play('extraction');
    if (
      snapshot.launch &&
      previous.launch &&
      Math.ceil(snapshot.launch.duration - snapshot.launch.elapsed) !==
        Math.ceil(previous.launch.duration - previous.launch.elapsed)
    )
      this.audio.play('countdown');
    const me = snapshot.actors.find((a) => a.id === actorId),
      before = previous.actors.find((a) => a.id === actorId);
    if (me && before && me.nodeId !== before.nodeId) this.audio.footstep('concrete');
    for (const cargo of snapshot.cargo) {
      const old = previous.cargo.find((c) => c.id === cargo.id);
      if (
        old &&
        old.custody !== cargo.custody &&
        (old.owner === actorId || cargo.owner === actorId)
      )
        this.audio.play('artifact');
    }
  }
  private updateMusic(): void {
    const ghosts = Object.values(this.world?.ghosts ?? {});
    this.audio.setMusic(
      this.mission?.phase === 'Extraction' || this.mission?.launch
        ? 'extraction'
        : ghosts.some((g) => g.state === 'Chase' || g.state === 'Interact')
          ? 'danger'
          : ghosts.some((g) => g.state === 'Alert' || g.state === 'Investigate') ||
              this.mission?.capture.progress.stage === 'challenge'
            ? 'tension'
            : 'calm',
    );
  }
  networkSnapshot(snapshot: NetworkWorld, playerId: string): void {
    const previous = this.world;
    this.world = snapshot;
    this.updateMusic();
    const me = snapshot.players[playerId];
    if (!me) return;
    this.audio.setOcclusionQuery((a, b) =>
      Object.values(snapshot.doors).some((door) => {
        if (door.open || Math.abs(b.z - a.z) < 0.001) return false;
        const t = (door.position.z - a.z) / (b.z - a.z);
        return t > 0 && t < 1 && Math.abs(a.x + (b.x - a.x) * t - door.position.x) < 3.6;
      }),
    );
    this.audio.setListener({ ...me.position, y: me.position.y + 0.65 }, me.yaw);
    const positions = new Map(Object.values(snapshot.ghosts).map((g) => [g.id, g.position]));
    this.ghosts(snapshot.ghostEvents, positions, snapshot.time);
    if (!previous) return;
    for (const door of Object.values(snapshot.doors)) {
      const old = previous.doors[door.id];
      if (old && old.open !== door.open) this.audio.play('door', { position: door.position });
    }
    const present = new Set(Object.keys(snapshot.players));
    for (const id of this.nextStep.keys()) if (!present.has(id)) this.nextStep.delete(id);
    for (const player of Object.values(snapshot.players)) {
      const old = previous.players[player.id];
      if (
        !old ||
        !player.connected ||
        old.epoch !== player.epoch ||
        !['Walking', 'Running', 'Carrying', 'Crouching'].includes(player.animation)
      )
        continue;
      const distance = Math.hypot(
        player.position.x - old.position.x,
        player.position.z - old.position.z,
      );
      if (
        distance > 0.005 &&
        distance < 3 &&
        snapshot.time >= (this.nextStep.get(player.id) ?? 0)
      ) {
        this.audio.footstep('concrete', player.position);
        this.nextStep.set(
          player.id,
          snapshot.time + (player.animation === 'Running' ? 0.32 : 0.55),
        );
      }
    }
  }
}
