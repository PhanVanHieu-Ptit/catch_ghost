import type { CaptureActorFacts, CaptureEnvironment, CaptureWorld } from '@da-hanh/shared';

/** Controlled stationary test fixture, shared by offline and server labs; not a mission world. */
export class CaptureBench implements CaptureWorld {
  readonly actors = new Map<string, { battery: number; connected: boolean }>();
  private reservation: { ghostId: string; actorId: string } | null = null;
  private custody: { ghostId: string; actorId: string; sealedId: string } | null = null;
  constructor(private readonly scenario: CaptureEnvironment) {}
  facts(actorId: string): CaptureActorFacts | null {
    const actor = this.actors.get(actorId);
    return actor
      ? { ...actor, active: true, freeHands: true, inRange: true, lineOfSight: true }
      : null;
  }
  environment(): CaptureEnvironment {
    return { ...this.scenario };
  }
  reserve(ghostId: string, actorId: string): boolean {
    if (this.custody || this.reservation || !this.actors.get(actorId)?.connected) return false;
    this.reservation = { ghostId, actorId };
    return true;
  }
  release(ghostId: string, actorId: string): void {
    if (this.reservation?.ghostId === ghostId && this.reservation.actorId === actorId)
      this.reservation = null;
  }
  seal(ghostId: string, actorId: string, sealedId: string): boolean {
    if (
      this.custody ||
      this.reservation?.ghostId !== ghostId ||
      this.reservation.actorId !== actorId ||
      !this.facts(actorId)?.connected ||
      (this.facts(actorId)?.battery ?? 0) <= 0
    )
      return false;
    this.custody = { ghostId, actorId, sealedId };
    return true;
  }
  drain(actorId: string, seconds: number): void {
    const actor = this.actors.get(actorId);
    if (actor) actor.battery = Math.max(0, actor.battery - seconds * 0.2);
  }
}
