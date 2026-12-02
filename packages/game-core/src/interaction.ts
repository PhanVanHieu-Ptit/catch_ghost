import type { Vector3 } from '@da-hanh/shared';

export type InteractionAction =
  'pickup' | 'join' | 'door' | 'switch' | 'use' | 'inspect' | 'finish';
export type InteractionReason =
  'busy' | 'overweight' | 'partner' | 'blocked' | 'missing' | 'battery' | 'hands';
export interface InteractionOption {
  readonly action: InteractionAction;
  readonly priority: number;
  readonly disabled: InteractionReason | null;
}
/** Implementations expose domain actions; the registry never owns render or physics handles. */
export interface Interactable {
  readonly id: string;
  isActive(): boolean;
  options(actor: string): readonly InteractionOption[];
  execute(actor: string, action: InteractionAction): boolean;
}
export interface InteractionRay {
  trace(origin: Vector3, direction: Vector3, reach: number, exclude?: string): string | null;
}
export interface InteractionPrompt extends InteractionOption {
  readonly target: string;
  readonly revision: number;
}
export class InteractionRegistry {
  private revision = 0;
  private readonly revisions = new Map<string, number>();
  private readonly entries = new Map<string, Interactable>();
  register(entry: Interactable): () => void {
    if (this.entries.has(entry.id)) throw new Error(`Duplicate interactable: ${entry.id}`);
    this.entries.set(entry.id, entry);
    this.revisions.set(entry.id, ++this.revision);
    let disposed = false;
    return () => {
      if (disposed) return;
      disposed = true;
      if (this.entries.get(entry.id) === entry) {
        this.entries.delete(entry.id);
        this.revisions.delete(entry.id);
      }
    };
  }
  get(id: string): Interactable | undefined {
    const entry = this.entries.get(id);
    return entry?.isActive() ? entry : undefined;
  }
  getRevision(id: string): number | undefined {
    return this.revisions.get(id);
  }
  clear(): void {
    this.entries.clear();
    this.revisions.clear();
  }
}
/** First collider occludes everything behind it. Priority orders actions on that visible target. */
export class InteractionDetector {
  prompt: InteractionPrompt | null = null;
  private readonly direction = { x: 0, y: 0, z: -1 };
  constructor(
    readonly registry: InteractionRegistry,
    private readonly physics: InteractionRay,
    private readonly reach: number,
  ) {}
  detect(
    actor: string,
    origin: Vector3,
    yaw: number,
    pitch: number,
    exclude?: string,
  ): InteractionPrompt | null {
    if (![origin.x, origin.y, origin.z, yaw, pitch].every(Number.isFinite))
      return (this.prompt = null);
    this.direction.x = -Math.sin(yaw) * Math.cos(pitch);
    this.direction.y = Math.sin(pitch);
    this.direction.z = -Math.cos(yaw) * Math.cos(pitch);
    const id = this.physics.trace(origin, this.direction, this.reach, exclude);
    const entry = id ? this.registry.get(id) : undefined;
    const options = entry
      ?.options(actor)
      .slice()
      .sort(
        (a, b) =>
          Number(a.disabled !== null) - Number(b.disabled !== null) ||
          b.priority - a.priority ||
          a.action.localeCompare(b.action),
      );
    const option = options?.[0];
    return (this.prompt =
      entry && option
        ? { ...option, target: entry.id, revision: this.registry.getRevision(entry.id)! }
        : null);
  }
  /** Caller supplies a freshly detected prompt. A destroyed target or changed permission rejects. */
  commit(actor: string, prompt: InteractionPrompt): boolean {
    if (prompt.revision !== this.registry.getRevision(prompt.target)) return false;
    const entry = this.registry.get(prompt.target);
    const option = entry?.options(actor).find((option) => option.action === prompt.action);
    return Boolean(entry && option && !option.disabled && entry.execute(actor, prompt.action));
  }
  get target(): string | null {
    return this.prompt?.target ?? null;
  }
}
