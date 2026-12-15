import { createStore } from 'zustand/vanilla';
import { Client, type Room } from '@colyseus/sdk';
import { FixedStepRunner, InventoryBench, InventorySystem } from '@da-hanh/game-core';
import { inventoryCatalog } from '@da-hanh/content';
import { INVENTORY_ROOM, inventoryCommandSchema } from '@da-hanh/protocol';
import type {
  InventoryAction,
  InventoryError,
  InventoryReceipt,
  InventorySnapshot,
} from '@da-hanh/shared';
interface InventoryView {
  snapshot: InventorySnapshot | null;
  actorId: string;
  roomId: string | null;
  status: 'idle' | 'connecting' | 'active' | 'disconnected' | 'error';
  receipt: InventoryReceipt | null;
  error: InventoryError | null;
  pending: boolean;
}
/** Lifecycle owner; UI never mutates a snapshot. No automatic command replay on conflicts. */
export class InventoryController {
  readonly store = createStore<InventoryView>(() => ({
    snapshot: null,
    actorId: 'investigator-1',
    roomId: null,
    status: 'idle',
    receipt: null,
    error: null,
    pending: false,
  }));
  private system: InventorySystem | null = null;
  private room: Room | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private sequence = 0;
  private disposed = false;
  startSolo(actors: readonly string[] = ['investigator-1', 'investigator-2']): void {
    if (this.disposed || this.store.getState().status !== 'idle') return;
    const bench = new InventoryBench();
    const system = new InventorySystem('equipment-workbench', inventoryCatalog, bench);
    for (const actor of actors) {
      bench.join(actor);
      system.addActor(actor);
    }
    this.system = system;
    this.store.setState({ status: 'active', snapshot: system.snapshot() });
    const runner = new FixedStepRunner({ fixedStepHz: 30, maxCatchupSteps: 5 }, (dt) =>
      system.step(dt),
    );
    let last = performance.now();
    this.timer = setInterval(() => {
      const now = performance.now();
      runner.advance((now - last) / 1000);
      last = now;
      this.store.setState({ snapshot: system.snapshot() });
    }, 100);
  }
  async startOnline(serverUrl: string, roomId?: string): Promise<void> {
    if (this.disposed || this.store.getState().status !== 'idle') return;
    this.store.setState({ status: 'connecting' });
    try {
      const client = new Client(serverUrl);
      const room = roomId ? await client.joinById(roomId) : await client.create(INVENTORY_ROOM);
      if (this.disposed) {
        await room.leave();
        return;
      }
      this.room = room;
      room.reconnection.enabled = false;
      this.store.setState({ actorId: room.sessionId, roomId: room.roomId, status: 'active' });
      room.onMessage('inventory-welcome', () => {});
      room.onMessage<InventorySnapshot>('inventory-snapshot', (snapshot) => {
        if (!this.disposed) this.store.setState({ snapshot });
      });
      room.onMessage<InventoryReceipt>('inventory-receipt', (receipt) => {
        if (!this.disposed) this.store.setState({ receipt, error: receipt.error, pending: false });
      });
      room.onMessage('inventory-invalid', () =>
        this.store.setState({ pending: false, error: 'invalid' }),
      );
      room.onLeave(() => {
        if (!this.disposed) this.store.setState({ status: 'disconnected', pending: false });
      });
      room.onError(() => {
        if (!this.disposed) this.store.setState({ status: 'error', pending: false });
      });
    } catch {
      if (!this.disposed) this.store.setState({ status: 'error', pending: false });
    }
  }
  selectActor(id: string): void {
    if (this.system && this.system.snapshot().actors.some((a) => a.id === id))
      this.store.setState({ actorId: id, error: null, receipt: null });
  }
  send(action: InventoryAction): void {
    const view = this.store.getState();
    if (this.disposed || !view.snapshot || view.status !== 'active' || view.pending) return;
    const parsed = inventoryCommandSchema.safeParse({
      sessionId: view.snapshot.sessionId,
      sequence: ++this.sequence,
      expectedRevision: view.snapshot.revision,
      action,
    });
    if (!parsed.success) {
      this.store.setState({ error: 'invalid' });
      return;
    }
    if (this.system) {
      const receipt = this.system.command(view.actorId, parsed.data);
      this.store.setState({ receipt, error: receipt.error, snapshot: this.system.snapshot() });
    } else if (this.room) {
      this.store.setState({ pending: true, error: null });
      this.room.send('inventory-command', parsed.data);
    }
  }
  dispose(): void {
    this.disposed = true;
    if (this.timer) clearInterval(this.timer);
    this.system?.dispose();
    this.system = null;
    if (this.room) {
      this.room.removeAllListeners();
      void this.room.leave();
      this.room = null;
    }
  }
}
