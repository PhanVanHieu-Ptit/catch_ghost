/** Seeded application-datagram impairment; WebSocket/TCP itself retransmits rather than losing messages. */
export class SimulatedLink<T> {
  private serial = 0;
  private seed: number;
  private queue: { at: number; order: number; payload: T }[] = [];
  dropped = 0;
  delivered = 0;
  constructor(
    readonly profile: { rtt: number; jitter: number; loss: number; duplicate: number },
    seed = 12345,
  ) {
    this.seed = seed >>> 0;
  }
  private random(): number {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }
  send(now: number, payload: T): void {
    if (this.random() < this.profile.loss) {
      this.dropped++;
      return;
    }
    const copies = this.random() < this.profile.duplicate ? 2 : 1;
    for (let i = 0; i < copies; i++)
      this.queue.push({
        at: now + Math.max(0, this.profile.rtt / 2 + (this.random() * 2 - 1) * this.profile.jitter),
        order: ++this.serial,
        payload: JSON.parse(JSON.stringify(payload)) as T,
      });
  }
  drain(now: number, receive: (message: T) => void): void {
    this.queue.sort((a, b) => a.at - b.at || a.order - b.order);
    const ready = this.queue.filter((message) => message.at <= now);
    this.queue = this.queue.filter((message) => message.at > now);
    for (const message of ready) {
      this.delivered++;
      receive(message.payload);
    }
  }
}
