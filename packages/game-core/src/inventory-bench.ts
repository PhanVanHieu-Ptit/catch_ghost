import type {
  InventoryActorFacts,
  InventoryEffectKind,
  InventoryWorld,
  Vector3,
} from '@da-hanh/shared';
/** Stationary equipment workbench. Not mission movement, evidence or rewards. */
export class InventoryBench implements InventoryWorld {
  readonly actors = new Map<string, InventoryActorFacts>();
  readonly locked = new Set<string>();
  readonly readings = [{ id: 'signal-13', position: { x: 0, y: 0, z: 1 } }];
  join(id: string): void {
    this.actors.set(id, {
      position: { x: 0, y: 0, z: 0 },
      active: true,
      connected: true,
      freeHand: true,
      acceptsTransfers: true,
      atSupply: true,
      damaged: false,
    });
  }
  actor(id: string): InventoryActorFacts | null {
    return this.actors.get(id) ?? null;
  }
  lineOfSight(): boolean {
    return true;
  }
  canDrop(_actorId: string, p: Vector3): boolean {
    return Math.abs(p.x) < 5 && Math.abs(p.z) < 5;
  }
  canDeploy(): boolean {
    return true;
  }
  captureLocked(itemId: string): boolean {
    return this.locked.has(itemId);
  }
  targets(actorId: string, kind: InventoryEffectKind): readonly string[] {
    const actor = this.actor(actorId);
    if (!actor || !['scan', 'image', 'bearing', 'drone'].includes(kind)) return [];
    return this.readings
      .filter(
        (r) => Math.hypot(r.position.x - actor.position.x, r.position.z - actor.position.z) <= 3,
      )
      .map((r) => r.id);
  }
}
