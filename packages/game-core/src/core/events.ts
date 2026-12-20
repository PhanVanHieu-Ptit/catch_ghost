/** Session-owned synchronous events. No global singleton, queue or retained history. */
export class EventBus<Events extends object> {
  private readonly listeners = new Map<keyof Events, Set<(payload: never) => void>>();
  private disposed = false;

  on<K extends keyof Events>(type: K, listener: (payload: Events[K]) => void): () => void {
    if (this.disposed) return () => {};
    let group = this.listeners.get(type);
    if (!group) this.listeners.set(type, (group = new Set()));
    const callback = listener as (payload: never) => void;
    group.add(callback);
    return () => {
      group.delete(callback);
    };
  }

  emit<K extends keyof Events>(type: K, payload: Events[K]): void {
    if (this.disposed) return;
    const group = this.listeners.get(type);
    if (!group) return;
    // Subscriptions added during dispatch start at the next event.
    for (const listener of [...group]) if (group.has(listener)) listener(payload as never);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const group of this.listeners.values()) group.clear();
    this.listeners.clear();
  }
}
