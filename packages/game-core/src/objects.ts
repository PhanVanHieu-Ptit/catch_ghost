import type { Vector3 } from '@da-hanh/shared';
import type { InteractionReason } from './interaction.js';

export interface CargoDefinition {
  readonly weight: number;
  readonly durability: number;
  readonly carriers: 1 | 2;
  readonly twoHanded: boolean;
  readonly label: 'sampleName' | 'heavyName' | 'pairName';
  readonly information: 'sampleInfo' | 'heavyInfo' | 'pairInfo';
}
export interface ObjectTuning {
  holdDistance: number;
  spring: number;
  damping: number;
  maxAcceleration: number;
  maxSpeed: number;
  maxAngularSpeed: number;
  rotationStep: number;
  maxStretch: number;
  pairDistance: number;
  blockedReleaseSeconds: number;
  recoverySeconds: number;
  impactThreshold: number;
  impactDamage: number;
  impactCooldown: number;
  carryDrainPerKg: number;
  boundsMin: readonly [number, number, number];
  boundsMax: readonly [number, number, number];
}
export interface ObjectPose {
  position: { x: number; y: number; z: number };
  rotation: { x: number; y: number; z: number; w: number };
}
export interface Placement extends ObjectPose {
  valid: boolean;
}
export interface ObjectPhysics {
  trace(origin: Vector3, direction: Vector3, reach: number, exclude?: string): string | null;
  readObject(id: string, pose: ObjectPose): boolean;
  setHeld(id: string, held: boolean): void;
  driveObject(id: string, target: Vector3, yaw: number, seconds: number): boolean;
  releaseObject(id: string): void;
  placement(
    id: string,
    origin: Vector3,
    direction: Vector3,
    yaw: number,
    reach: number,
  ): Placement | null;
  placeObject(id: string, pose: ObjectPose): boolean;
  isObjectClear(id: string, pose: ObjectPose): boolean;
  recoverObject(id: string, pose: ObjectPose): boolean;
  impactSpeed(id: string): number;
}
export interface Carrier {
  readonly id: string;
  readonly position: Vector3;
  yaw: number;
  pitch: number;
  eyeOffset: number;
  baseLoad: number;
  hardLoad: number;
  active: boolean;
}
export interface CargoObject {
  readonly id: string;
  readonly definition: CargoDefinition;
  readonly pose: ObjectPose;
  readonly spawn: ObjectPose;
  readonly owners: Set<string>;
  durability: number;
  yaw: number;
  state: 'world' | 'waiting' | 'carried' | 'recovery';
  blockedSeconds: number;
  invalidSeconds: number;
  impactWait: number;
}
const poseAt = (p: Vector3): ObjectPose => ({
  position: { ...p },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
});
const distance = (a: Vector3, b: Vector3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
/** One authoritative instance per ID; transport may feed actors/commands into this same domain. */
export class PhysicsObjectSystem {
  readonly objects = new Map<string, CargoObject>();
  readonly actors = new Map<string, Carrier>();
  private readonly target = { x: 0, y: 0, z: 0 };
  constructor(
    readonly tuning: ObjectTuning,
    private readonly physics: ObjectPhysics,
    private readonly reach: number,
    private readonly onEvent: (event: 'drop' | 'recovery' | 'damage') => void = () => undefined,
  ) {}
  register(id: string, definition: CargoDefinition, position: Vector3): void {
    if (this.objects.has(id)) throw new Error(`Duplicate cargo: ${id}`);
    this.objects.set(id, {
      id,
      definition,
      pose: poseAt(position),
      spawn: poseAt(position),
      owners: new Set(),
      durability: definition.durability,
      yaw: 0,
      state: 'world',
      blockedSeconds: 0,
      invalidSeconds: 0,
      impactWait: 0,
    });
  }
  held(actor: string): CargoObject | undefined {
    for (const object of this.objects.values()) if (object.owners.has(actor)) return object;
    return undefined;
  }
  load(actor: string): number {
    const carrier = this.actors.get(actor);
    const held = this.held(actor);
    return (
      (carrier?.baseLoad ?? 0) + (held ? held.definition.weight / held.definition.carriers : 0)
    );
  }
  pickupReason(actorId: string, id: string): InteractionReason | null {
    const actor = this.actors.get(actorId),
      object = this.objects.get(id);
    if (!actor?.active || !object || object.state === 'recovery') return 'missing';
    if (
      !Number.isFinite(actor.baseLoad) ||
      actor.baseLoad < 0 ||
      !Number.isFinite(actor.hardLoad) ||
      actor.hardLoad <= 0
    )
      return 'overweight';
    if (this.held(actorId) || object.owners.size >= object.definition.carriers) return 'busy';
    if (
      object.definition.carriers === 2 &&
      [...this.actors.values()].filter((actor) => actor.active).length < 2
    )
      return 'partner';
    if (actor.baseLoad + object.definition.weight / object.definition.carriers > actor.hardLoad)
      return 'overweight';
    const origin = {
      x: actor.position.x,
      y: actor.position.y + actor.eyeOffset,
      z: actor.position.z,
    };
    const p = object.pose.position;
    const length = distance(origin, p);
    if (
      !Number.isFinite(length) ||
      length < 0.001 ||
      this.physics.trace(
        origin,
        {
          x: (p.x - origin.x) / length,
          y: (p.y - origin.y) / length,
          z: (p.z - origin.z) / length,
        },
        this.reach,
      ) !== id
    )
      return 'blocked';
    return null;
  }
  /** Reach/LOS are validated by the interaction authority immediately before this transaction. */
  pickup(actor: string, id: string): boolean {
    if (this.pickupReason(actor, id)) return false;
    const object = this.objects.get(id)!;
    object.owners.add(actor);
    object.state = object.owners.size === object.definition.carriers ? 'carried' : 'waiting';
    object.blockedSeconds = 0;
    this.physics.setHeld(id, object.state === 'carried');
    return true;
  }
  drop(actor: string): boolean {
    const object = this.held(actor);
    if (!object) return false;
    this.release(object);
    this.onEvent('drop');
    return true;
  }
  private release(object: CargoObject): void {
    // Pair loss always lowers safely; there is no implicit, overweight solo takeover.
    object.owners.clear();
    object.state = 'world';
    object.blockedSeconds = 0;
    this.physics.setHeld(object.id, false);
    this.physics.releaseObject(object.id);
  }
  disconnect(actor: string): void {
    this.drop(actor);
    this.actors.delete(actor);
  }
  remove(id: string): void {
    const object = this.objects.get(id);
    if (object) this.release(object);
    this.objects.delete(id);
  }
  rotate(actor: string, direction: number): boolean {
    const object = this.held(actor);
    if (!object || !Number.isFinite(direction) || object.state !== 'carried') return false;
    // Only the first carrier drives rotation, avoiding competing pair commands.
    if (object.owners.values().next().value !== actor) return false;
    object.yaw = (object.yaw + Math.sign(direction) * this.tuning.rotationStep) % (Math.PI * 2);
    return true;
  }
  preview(actorId: string, reach: number): Placement | null {
    const actor = this.actors.get(actorId),
      object = this.held(actorId);
    if (!actor?.active || !object || object.state !== 'carried') return null;
    return this.physics.placement(
      object.id,
      { x: actor.position.x, y: actor.position.y + actor.eyeOffset, z: actor.position.z },
      {
        x: -Math.sin(actor.yaw) * Math.cos(actor.pitch),
        y: Math.sin(actor.pitch),
        z: -Math.cos(actor.yaw) * Math.cos(actor.pitch),
      },
      actor.yaw + object.yaw,
      reach,
    );
  }
  place(actor: string, reach: number): boolean {
    const object = this.held(actor),
      preview = this.preview(actor, reach);
    if (!object || !preview?.valid || !this.physics.placeObject(object.id, preview)) return false;
    this.release(object);
    return true;
  }
  step(seconds: number): void {
    if (!Number.isFinite(seconds) || seconds <= 0 || seconds > 0.1)
      throw new Error('Object timestep must be in (0, 0.1]');
    for (const object of this.objects.values()) {
      if (!this.physics.readObject(object.id, object.pose)) {
        this.remove(object.id);
        continue;
      }
      object.impactWait = Math.max(0, object.impactWait - seconds);
      const impact = this.physics.impactSpeed(object.id);
      if (impact > this.tuning.impactThreshold && object.impactWait === 0) {
        object.durability = Math.max(
          0,
          object.durability - (impact - this.tuning.impactThreshold) * this.tuning.impactDamage,
        );
        object.impactWait = this.tuning.impactCooldown;
        this.onEvent('damage');
      }
      const p = object.pose.position;
      const inBounds = [p.x, p.y, p.z].every(
        (v, i) =>
          Number.isFinite(v) && v >= this.tuning.boundsMin[i]! && v <= this.tuning.boundsMax[i]!,
      );
      const clear = inBounds && this.physics.isObjectClear(object.id, object.pose);
      object.invalidSeconds = clear ? 0 : object.invalidSeconds + seconds;
      if (object.invalidSeconds >= this.tuning.recoverySeconds) {
        this.release(object);
        object.state = 'recovery';
        // A fixed original socket prevents recovery from skipping doors or granting free travel.
        if (this.physics.recoverObject(object.id, object.spawn)) {
          Object.assign(object.pose.position, object.spawn.position);
          Object.assign(object.pose.rotation, object.spawn.rotation);
          object.state = 'world';
          object.invalidSeconds = 0;
          this.onEvent('recovery');
        }
        continue;
      }
      if (!object.owners.size) continue;
      const owners = [...object.owners].map((id) => this.actors.get(id));
      if (
        owners.some(
          (actor) =>
            !actor?.active ||
            !Number.isFinite(actor.baseLoad) ||
            actor.baseLoad + object.definition.weight / object.definition.carriers >
              actor.hardLoad ||
            distance(actor.position, p) > this.tuning.maxStretch,
        )
      ) {
        this.release(object);
        this.onEvent('drop');
        continue;
      }
      const first = owners[0]!;
      if (
        owners.length === 2 &&
        distance(first.position, owners[1]!.position) > this.tuning.pairDistance
      ) {
        this.release(object);
        this.onEvent('drop');
        continue;
      }
      if (object.state === 'waiting') continue;
      this.target.x = 0;
      this.target.y = 0;
      this.target.z = 0;
      for (const actor of owners) {
        this.target.x += actor!.position.x - Math.sin(actor!.yaw) * this.tuning.holdDistance;
        this.target.y += actor!.position.y + actor!.eyeOffset - 0.35;
        this.target.z += actor!.position.z - Math.cos(actor!.yaw) * this.tuning.holdDistance;
      }
      this.target.x /= owners.length;
      this.target.y /= owners.length;
      this.target.z /= owners.length;
      const reached = this.physics.driveObject(
        object.id,
        this.target,
        first.yaw + object.yaw,
        seconds,
      );
      object.blockedSeconds = reached ? 0 : object.blockedSeconds + seconds;
      if (object.blockedSeconds >= this.tuning.blockedReleaseSeconds) {
        this.release(object);
        this.onEvent('drop');
      }
    }
  }
  dispose(): void {
    for (const object of this.objects.values()) this.release(object);
    this.objects.clear();
    this.actors.clear();
  }
}
