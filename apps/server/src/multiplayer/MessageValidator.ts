import { lobbyCommandSchema, missionCommandSchema, teamCommandSchema } from '@da-hanh/protocol';

/** Strict schema plus monotonic sequence per actor/channel; no payload can select an actor. */
export class MessageValidator {
  private readonly sequences = new Map<string, number>();
  lobby(actor: string, payload: unknown) {
    const parsed = lobbyCommandSchema.safeParse(payload);
    if (!parsed.success || !this.accept(`${actor}/lobby`, parsed.data.sequence)) return null;
    return parsed.data;
  }
  match(actor: string, payload: unknown) {
    const parsed = missionCommandSchema.safeParse(payload);
    if (!parsed.success || !this.accept(`${actor}/match`, parsed.data.sequence)) return null;
    return parsed.data;
  }
  team(actor: string, payload: unknown) {
    const parsed = teamCommandSchema.safeParse(payload);
    if (!parsed.success || !this.accept(`${actor}/team`, parsed.data.sequence)) return null;
    return parsed.data;
  }
  private accept(key: string, sequence: number): boolean {
    if (sequence <= (this.sequences.get(key) ?? 0)) return false;
    this.sequences.set(key, sequence);
    return true;
  }
  clear(): void {
    this.sequences.clear();
  }
  forget(actor: string): void {
    this.sequences.delete(`${actor}/lobby`);
    this.sequences.delete(`${actor}/match`);
    this.sequences.delete(`${actor}/team`);
  }
}
