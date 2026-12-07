import type {
  InventoryAction,
  InventoryActor,
  InventoryCatalog,
  InventoryCommand,
  InventoryDestination,
  InventoryError,
  InventoryItem,
  InventoryLocation,
  InventoryReceipt,
  InventorySnapshot,
  InventoryWorld,
  ItemDefinition,
  Vector3,
} from '@da-hanh/shared';

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
class Rejection extends Error {
  constructor(readonly reason: InventoryError) {
    super(reason);
  }
}
function requireRule(condition: unknown, error: InventoryError): asserts condition {
  if (!condition) throw new Rejection(error);
}
function distance(a: Vector3, b: Vector3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}
function custodian(item: InventoryItem): string | null {
  return item.location.kind === 'world' ? null : item.location.actorId;
}
function sameSlot(a: InventoryLocation, b: InventoryLocation): boolean {
  if (a.kind === 'world' || b.kind === 'world') return false;
  return (
    a.kind === b.kind &&
    a.actorId === b.actorId &&
    (a.kind === 'backpack' && b.kind === 'backpack'
      ? a.index === b.index
      : a.kind === 'equipment' && b.kind === 'equipment' && a.slot === b.slot)
  );
}
export function inventoryWeight(
  state: InventorySnapshot,
  actorId: string,
  catalog: InventoryCatalog,
): number {
  return state.items
    .filter((i) => custodian(i) === actorId)
    .reduce(
      (sum, i) =>
        sum + catalog.items.find((d) => d.id === i.definitionId)!.weightGrams * i.quantity,
      0,
    );
}
export function inventoryCapacity(
  state: InventorySnapshot,
  actorId: string,
  catalog: InventoryCatalog,
): number {
  const bag = state.items.find(
    (i) =>
      i.location.kind === 'equipment' &&
      i.location.actorId === actorId &&
      i.location.slot === 'bag',
  );
  return (
    catalog.backpackSlots +
    (bag ? catalog.items.find((d) => d.id === bag.definitionId)!.capacityBonus : 0)
  );
}

/** Single authority owns the ledger. No renderer, network or persistence dependencies.
 * Commands mutate an isolated draft; validation completes before the single commit.
 * Sequence high-water marks survive resource depletion and item deletion for this session.
 */
export class InventorySystem {
  private state: InventorySnapshot;
  private nextId = 0;
  private effectSequence = 0;
  private disposed = false;
  private readonly grantedActors = new Set<string>();
  private readonly receipts = new Map<string, { command: string; receipt: InventoryReceipt }>();
  private readonly definitions: Map<string, ItemDefinition>;
  constructor(
    sessionId: string,
    readonly catalog: InventoryCatalog,
    private readonly world: InventoryWorld,
  ) {
    this.state = { sessionId, revision: 0, time: 0, actors: [], items: [], effects: [] };
    this.definitions = new Map(catalog.items.map((d) => [d.id, copy(d)]));
  }
  snapshot(): InventorySnapshot {
    return copy(this.state);
  }
  private definition(item: InventoryItem): ItemDefinition {
    const d = this.definitions.get(item.definitionId);
    requireRule(d, 'invalid');
    return d;
  }
  /** Authority-only preparation; repeated joins never grant the kit twice. */
  addActor(actorId: string, originAccountId = actorId): boolean {
    if (this.disposed || !actorId || this.grantedActors.has(actorId)) return false;
    const draft = this.snapshot();
    draft.actors.push({
      id: actorId,
      quickSlots: Array<string | null>(this.catalog.quickSlots).fill(null),
      selectedItemId: null,
      rechargingItemId: null,
    });
    const previousId = this.nextId;
    let backpackIndex = 0;
    for (const { definitionId, quantity } of this.catalog.starter) {
      const d = this.definitions.get(definitionId)!;
      const location: InventoryLocation =
        d.slot === 'bag'
          ? { kind: 'equipment', actorId, slot: 'bag' }
          : { kind: 'backpack', actorId, index: backpackIndex++ };
      draft.items.push({
        id: `${draft.sessionId}/item/${++this.nextId}`,
        definitionId,
        originAccountId,
        quantity,
        durability: d.durabilityMax,
        battery: d.batteryMax,
        energy: d.energyMax,
        readyAt: 0,
        active: false,
        deployed: false,
        location,
      });
    }
    try {
      this.validate(draft);
    } catch {
      this.nextId = previousId;
      return false;
    }
    draft.revision++;
    this.state = draft;
    this.grantedActors.add(actorId);
    return true;
  }
  /** Disconnect drops the same instances. No reset of durability, charge or cooldown. */
  removeActor(actorId: string): void {
    const facts = this.world.actor(actorId);
    if (!facts || !this.state.actors.some((a) => a.id === actorId)) return;
    const draft = this.snapshot();
    for (const i of draft.items)
      if (custodian(i) === actorId) {
        i.location = { kind: 'world', position: copy(facts.position) };
        i.active = false;
        i.deployed = false;
      }
    draft.actors = draft.actors.filter((a) => a.id !== actorId);
    this.cleanReferences(draft);
    draft.revision++;
    this.state = draft;
  }
  command(actorId: string, command: InventoryCommand): InventoryReceipt {
    const previous = this.receipts.get(actorId);
    const fingerprint = JSON.stringify(command);
    if (previous && command.sequence <= previous.receipt.sequence) {
      if (command.sequence === previous.receipt.sequence && fingerprint === previous.command)
        return copy(previous.receipt);
      return {
        sequence: command.sequence,
        ok: false,
        error: 'sequence',
        revision: this.state.revision,
      };
    }
    let error: InventoryError | null = null;
    const draft = this.snapshot();
    const nextId = this.nextId;
    const effectSequence = this.effectSequence;
    try {
      requireRule(
        !this.disposed &&
          Number.isSafeInteger(command.sequence) &&
          command.sequence > 0 &&
          Number.isSafeInteger(command.expectedRevision) &&
          command.sessionId === draft.sessionId,
        'invalid',
      );
      const actor = draft.actors.find((a) => a.id === actorId);
      const facts = this.world.actor(actorId);
      requireRule(actor && facts?.active && facts.connected, 'ownership');
      requireRule(command.expectedRevision === draft.revision, 'stale');
      this.apply(draft, actor, command.action);
      this.cleanReferences(draft);
      this.validate(draft);
      draft.revision++;
      this.state = draft;
    } catch (e) {
      this.nextId = nextId;
      this.effectSequence = effectSequence;
      if (!(e instanceof Rejection)) throw e;
      error = e.reason;
    }
    const receipt: InventoryReceipt = {
      sequence: command.sequence,
      ok: error === null,
      error,
      revision: this.state.revision,
    };
    if (Number.isSafeInteger(command.sequence) && command.sequence > 0)
      this.receipts.set(actorId, { command: fingerprint, receipt });
    return copy(receipt);
  }
  private owned(state: InventorySnapshot, actor: InventoryActor, itemId: string): InventoryItem {
    const i = state.items.find((i) => i.id === itemId);
    requireRule(i && custodian(i) === actor.id, 'ownership');
    return i;
  }
  private movable(item: InventoryItem): void {
    requireRule(!item.active && !item.deployed && !this.world.captureLocked(item.id), 'locked');
  }
  private nearby(actorId: string, position: Vector3): void {
    const from = this.world.actor(actorId)!.position;
    requireRule(
      distance(from, position) <= this.catalog.reach && this.world.lineOfSight(from, position),
      'reach',
    );
  }
  private destination(actor: InventoryActor, to: InventoryDestination): InventoryLocation {
    if (to.kind === 'world') {
      const from = this.world.actor(actor.id)!.position;
      const position = { x: from.x, y: from.y, z: from.z + 0.5 };
      requireRule(this.world.canDrop(actor.id, position), 'reach');
      return { kind: 'world', position };
    }
    if (to.actorId !== actor.id) {
      const target = this.world.actor(to.actorId);
      requireRule(target?.active && target.connected, 'ownership');
      requireRule(target.acceptsTransfers, 'consent');
      this.nearby(actor.id, target.position);
    }
    return copy(to);
  }
  private move(
    state: InventorySnapshot,
    actor: InventoryActor,
    action: Extract<InventoryAction, { type: 'move' }>,
  ): void {
    const item = state.items.find((i) => i.id === action.itemId);
    requireRule(item, 'invalid');
    const sourceOwner = custodian(item);
    requireRule(sourceOwner === null || sourceOwner === actor.id, 'ownership');
    this.movable(item);
    if (item.location.kind === 'world') {
      this.nearby(actor.id, item.location.position);
      requireRule(this.world.actor(actor.id)!.freeHand, 'equipment');
      requireRule(action.to.kind !== 'world' && action.to.actorId === actor.id, 'ownership');
    }
    requireRule(
      Number.isSafeInteger(action.quantity) &&
        action.quantity > 0 &&
        action.quantity <= item.quantity,
      'stack',
    );
    const to = this.destination(actor, action.to);
    requireRule(!sameSlot(item.location, to), 'invalid');
    if (to.kind !== 'world')
      requireRule(
        state.actors.some((a) => a.id === to.actorId),
        'ownership',
      );
    const other = state.items.find((i) => sameSlot(i.location, to));
    const d = this.definition(item);
    if (other) {
      this.movable(other);
      const compatible =
        d.stackLimit > 1 &&
        other.definitionId === item.definitionId &&
        other.originAccountId === item.originAccountId &&
        other.durability === item.durability &&
        other.battery === item.battery &&
        other.energy === item.energy &&
        other.readyAt === item.readyAt;
      if (compatible) {
        requireRule(other.quantity + action.quantity <= d.stackLimit, 'stack');
        other.quantity += action.quantity;
        item.quantity -= action.quantity;
        if (item.quantity === 0) state.items = state.items.filter((i) => i.id !== item.id);
      } else {
        // Swapping is local only: a transfer must never pull equipment out of its recipient.
        requireRule(
          sourceOwner === actor.id &&
            custodian(other) === actor.id &&
            action.quantity === item.quantity,
          'occupied',
        );
        const from = copy(item.location);
        item.location = to;
        other.location = from;
      }
    } else if (action.quantity === item.quantity) item.location = to;
    else {
      requireRule(d.stackLimit > 1, 'stack');
      item.quantity -= action.quantity;
      state.items.push({
        ...copy(item),
        id: `${state.sessionId}/item/${++this.nextId}`,
        quantity: action.quantity,
        location: to,
      });
    }
  }
  private apply(state: InventorySnapshot, actor: InventoryActor, action: InventoryAction): void {
    if (action.type === 'move') {
      this.move(state, actor, action);
      return;
    }
    if (action.type === 'bind') {
      requireRule(
        Number.isInteger(action.index) &&
          action.index >= 0 &&
          action.index < this.catalog.quickSlots,
        'invalid',
      );
      if (action.itemId !== null) this.owned(state, actor, action.itemId);
      for (let index = 0; index < actor.quickSlots.length; index++)
        if (action.itemId !== null && actor.quickSlots[index] === action.itemId)
          actor.quickSlots[index] = null;
      actor.quickSlots[action.index] = action.itemId;
      return;
    }
    const item = this.owned(state, actor, action.itemId);
    const d = this.definition(item);
    if (action.type === 'select') {
      actor.selectedItemId = item.id;
      actor.rechargingItemId = null;
      return;
    }
    if (action.type === 'stop') {
      requireRule(!this.world.captureLocked(item.id), 'locked');
      item.active = false;
      item.deployed = false;
      actor.rechargingItemId = null;
      return;
    }
    if (action.type === 'recharge') {
      requireRule(
        this.world.actor(actor.id)!.atSupply && !this.world.actor(actor.id)!.damaged,
        'supply',
      );
      requireRule(
        (item.battery < d.batteryMax || item.energy < d.energyMax) &&
          !item.active &&
          !item.deployed,
        'battery',
      );
      actor.selectedItemId = item.id;
      actor.rechargingItemId = item.id;
      return;
    }
    requireRule(action.type === 'use', 'invalid');
    requireRule(!this.world.captureLocked(item.id), 'locked');
    requireRule(d.durabilityMax === 0 || item.durability > 0, 'broken');
    requireRule(!item.active && !item.deployed, 'locked');
    requireRule(state.time + 1e-9 >= item.readyAt, 'cooldown');
    if (d.effect === 'bag') {
      this.move(state, actor, {
        type: 'move',
        itemId: item.id,
        quantity: 1,
        to: { kind: 'equipment', actorId: actor.id, slot: 'bag' },
      });
      return;
    }
    requireRule(this.world.actor(actor.id)!.freeHand || d.slot === 'body', 'equipment');
    if (d.effect === 'cell') {
      const target = this.owned(state, actor, action.targetItemId ?? actor.selectedItemId ?? '');
      const targetDefinition = this.definition(target);
      requireRule(
        target.battery < targetDefinition.batteryMax && !target.active && !target.deployed,
        'battery',
      );
      requireRule(!this.world.captureLocked(target.id), 'locked');
      target.battery = Math.min(
        targetDefinition.batteryMax,
        target.battery + this.catalog.cellCharge,
      );
      item.quantity--;
      if (item.quantity === 0) state.items = state.items.filter((i) => i.id !== item.id);
    } else {
      requireRule(item.location.kind === 'equipment', 'equipment');
      requireRule(
        item.battery + 1e-9 >= d.batteryCost && (d.batteryDrain === 0 || item.battery > 0),
        'battery',
      );
      requireRule(
        item.energy + 1e-9 >= d.energyCost && (d.energyDrain === 0 || item.energy > 0),
        'energy',
      );
      if (d.effect === 'anchor' || d.effect === 'drone') {
        requireRule(this.world.canDeploy(actor.id, d.effect), 'reach');
        item.deployed = true;
      }
      item.battery = Math.max(0, item.battery - d.batteryCost);
      item.energy = Math.max(0, item.energy - d.energyCost);
      item.durability = Math.max(0, item.durability - d.wear);
      item.active = d.batteryDrain > 0 || d.energyDrain > 0;
      item.readyAt = state.time + d.cooldown;
      if (d.durabilityMax > 0 && item.durability === 0) item.active = false;
      actor.selectedItemId = item.id;
      actor.rechargingItemId = null;
    }
    state.effects.push({
      sequence: ++this.effectSequence,
      actorId: actor.id,
      itemId: item.id,
      kind: d.effect,
      targets: [...this.world.targets(actor.id, d.effect)],
      position: copy(this.world.actor(actor.id)!.position),
      expiresAt: state.time + 5,
    });
    state.effects = state.effects.slice(-64);
  }
  private cleanReferences(state: InventorySnapshot): void {
    for (const a of state.actors) {
      const owns = (id: string | null) =>
        id !== null && state.items.some((i) => i.id === id && custodian(i) === a.id);
      a.quickSlots = a.quickSlots.map((id) => (owns(id) ? id : null));
      if (!owns(a.selectedItemId)) a.selectedItemId = null;
      if (!owns(a.rechargingItemId)) a.rechargingItemId = null;
    }
  }
  private validate(state: InventorySnapshot): void {
    requireRule(new Set(state.items.map((i) => i.id)).size === state.items.length, 'invalid');
    const occupied = new Set<string>();
    for (const i of state.items) {
      const d = this.definition(i);
      requireRule(
        Number.isSafeInteger(i.quantity) && i.quantity > 0 && i.quantity <= d.stackLimit,
        'stack',
      );
      requireRule(
        Number.isFinite(i.durability) &&
          i.durability >= 0 &&
          i.durability <= d.durabilityMax &&
          Number.isFinite(i.battery) &&
          i.battery >= 0 &&
          i.battery <= d.batteryMax &&
          Number.isFinite(i.energy) &&
          i.energy >= 0 &&
          i.energy <= d.energyMax &&
          Number.isFinite(i.readyAt),
        'invalid',
      );
      if (i.location.kind === 'world') continue;
      const loc = i.location;
      requireRule(
        state.actors.some((a) => a.id === loc.actorId),
        'ownership',
      );
      if (loc.kind === 'backpack') {
        requireRule(
          Number.isInteger(loc.index) &&
            loc.index >= 0 &&
            loc.index < inventoryCapacity(state, loc.actorId, this.catalog),
          'capacity',
        );
      } else requireRule(d.slot === loc.slot && i.quantity === 1, 'equipment');
      const key = `${loc.actorId}/${loc.kind}/${loc.kind === 'backpack' ? loc.index : loc.slot}`;
      requireRule(!occupied.has(key), 'occupied');
      occupied.add(key);
    }
    for (const a of state.actors)
      requireRule(
        inventoryWeight(state, a.id, this.catalog) <= this.catalog.maxWeightGrams,
        'weight',
      );
  }
  /** Fixed-step authority clock. Passive scanner consumes nothing. No timer owned here. */
  step(dt: number): void {
    if (this.disposed) return;
    if (!Number.isFinite(dt) || dt <= 0 || dt > 1) throw new Error('Invalid inventory timestep');
    this.state.time += dt;
    this.state.effects = this.state.effects.filter((e) => e.expiresAt > this.state.time);
    for (const item of this.state.items) {
      const d = this.definition(item);
      if (item.active) {
        item.battery = Math.max(0, item.battery - d.batteryDrain * dt);
        item.energy = Math.max(0, item.energy - d.energyDrain * dt);
        if ((d.batteryDrain > 0 && item.battery === 0) || (d.energyDrain > 0 && item.energy === 0))
          item.active = false;
      }
    }
    for (const a of this.state.actors)
      if (a.rechargingItemId) {
        const i = this.state.items.find((i) => i.id === a.rechargingItemId);
        const facts = this.world.actor(a.id);
        if (
          !i ||
          !facts?.connected ||
          !facts.active ||
          !facts.atSupply ||
          facts.damaged ||
          i.active ||
          a.selectedItemId !== i.id ||
          custodian(i) !== a.id
        ) {
          a.rechargingItemId = null;
          continue;
        }
        const d = this.definition(i);
        i.battery = Math.min(d.batteryMax, i.battery + this.catalog.rechargeRate * dt);
        i.energy = Math.min(d.energyMax, i.energy + this.catalog.rechargeRate * dt);
        if (i.battery >= d.batteryMax && i.energy >= d.energyMax) a.rechargingItemId = null;
      }
  }
  dispose(): void {
    this.disposed = true;
    this.receipts.clear();
  }
}
