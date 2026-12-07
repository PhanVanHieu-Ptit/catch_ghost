import { Room, type Client } from '@colyseus/core';
import { FixedStepRunner, InventoryBench, InventorySystem } from '@da-hanh/game-core';
import { inventoryCatalog } from '@da-hanh/content';
import { inventoryCommandSchema } from '@da-hanh/protocol';

/** Server-owned in-memory workbench, independent of account inventory/mission settlement. */
export class InventoryRoom extends Room {
  override maxClients = 4;
  override maxMessagesPerSecond = 30;
  private inventory!: InventorySystem;
  private bench = new InventoryBench();
  override onCreate(): void {
    this.inventory = new InventorySystem(this.roomId, inventoryCatalog, this.bench);
    let publish = 0;
    const runner = new FixedStepRunner({ fixedStepHz: 30, maxCatchupSteps: 5 }, (dt) => {
      this.inventory.step(dt);
      publish += dt;
      if (publish >= 0.1 - 1e-9) {
        publish = 0;
        this.broadcast('inventory-snapshot', this.inventory.snapshot());
      }
    });
    this.setSimulationInterval((delta) => runner.advance(delta / 1000), 1000 / 30);
    this.onMessage<unknown>('inventory-command', (client, payload) => {
      const parsed = inventoryCommandSchema.safeParse(payload);
      if (!parsed.success) {
        client.send('inventory-invalid', { code: 'invalid' });
        return;
      }
      const receipt = this.inventory.command(client.sessionId, parsed.data);
      this.broadcast('inventory-snapshot', this.inventory.snapshot());
      client.send('inventory-receipt', receipt);
    });
    this.onMessage('*', (client) => client.send('inventory-invalid', { code: 'invalid' }));
  }
  override onJoin(client: Client): void {
    this.bench.join(client.sessionId);
    if (!this.inventory.addActor(client.sessionId)) throw new Error('Inventory roster rejected');
    client.send('inventory-welcome', { actorId: client.sessionId });
    this.broadcast('inventory-snapshot', this.inventory.snapshot());
  }
  private detach(client: Client): void {
    this.inventory.removeActor(client.sessionId);
    this.bench.actors.delete(client.sessionId);
    this.broadcast('inventory-snapshot', this.inventory.snapshot());
  }
  override onDrop(client: Client): void {
    this.detach(client);
  }
  override onLeave(client: Client): void {
    this.detach(client);
  }
  override onDispose(): void {
    this.inventory?.dispose();
  }
}
