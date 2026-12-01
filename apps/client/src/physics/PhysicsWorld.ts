import RAPIER from '@dimforge/rapier3d-compat';
import type { EnginePhysics, PhysicsPort, PrototypeDefinition } from '@da-hanh/game-core';
import type { Vector3 } from '@da-hanh/shared';

let initialization: Promise<void> | undefined;
export function preloadPhysics(): Promise<void> {
  initialization ??= RAPIER.init().catch((error: unknown) => {
    initialization = undefined;
    throw error;
  });
  return initialization;
}
/** Sole owner of Rapier handles. No React or renderer dependency. */
export class PhysicsWorld implements EnginePhysics, PhysicsPort {
  readonly world: RAPIER.World;
  private readonly bodies = new Map<string, RAPIER.RigidBody>();
  private readonly ids = new Map<number, string>();
  private readonly controller: RAPIER.KinematicCharacterController;
  private readonly player: RAPIER.RigidBody;
  private readonly capsule: RAPIER.Collider;
  private readonly ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 });
  private readonly nextPosition = { x: 0, y: 0, z: 0 };
  private disposed = false;
  private crouched = false;
  grounded = false;
  ceiling = false;
  private readonly standingShape: RAPIER.Capsule;
  private readonly crouchingShape: RAPIER.Capsule;
  private readonly cameraShape: RAPIER.Ball;
  private readonly identity = { x: 0, y: 0, z: 0, w: 1 };
  private readonly cameraDirection = { x: 0, y: 0, z: 0 };
  private readonly crouchOffset: number;
  private readonly snap: number;
  private readonly stepHeight: number;
  private readonly stepWidth: number;
  constructor(config: PrototypeDefinition) {
    const tuning = config.controller;
    this.standingShape = new RAPIER.Capsule(config.playerHalfHeight, config.playerRadius);
    this.crouchingShape = new RAPIER.Capsule(tuning.crouchHalfHeight, config.playerRadius);
    this.cameraShape = new RAPIER.Ball(tuning.cameraRadius);
    this.crouchOffset = config.playerHalfHeight - tuning.crouchHalfHeight;
    this.snap = tuning.groundSnap;
    this.stepHeight = tuning.stepHeight;
    this.stepWidth = tuning.stepWidth;
    this.world = new RAPIER.World({ x: 0, y: -config.gravity, z: 0 });
    this.controller = this.world.createCharacterController(0.015);
    this.controller.setSlideEnabled(true);
    this.controller.setMaxSlopeClimbAngle((tuning.maxSlopeDegrees * Math.PI) / 180);
    this.controller.setMinSlopeSlideAngle((tuning.slideSlopeDegrees * Math.PI) / 180);
    this.controller.enableSnapToGround(this.snap);
    this.controller.enableAutostep(this.stepHeight, this.stepWidth, false);
    for (const entity of config.entities) {
      if (entity.kind === 'start') continue;
      const [x, y, z] = entity.position;
      const body = this.world.createRigidBody(
        (entity.kind === 'player' || entity.kind === 'door'
          ? RAPIER.RigidBodyDesc.kinematicPositionBased()
          : RAPIER.RigidBodyDesc.fixed()
        ).setTranslation(x, y, z),
      );
      const shape =
        entity.kind === 'player'
          ? RAPIER.ColliderDesc.capsule(config.playerHalfHeight, config.playerRadius)
          : RAPIER.ColliderDesc.cuboid(entity.size[0] / 2, entity.size[1] / 2, entity.size[2] / 2);
      const collider = this.world.createCollider(shape, body);
      this.bodies.set(entity.id, body);
      this.ids.set(collider.handle, entity.id);
    }
    this.player = this.bodies.get('player')!;
    this.capsule = this.player.collider(0);
    // Populate queries before the first controller movement.
    this.world.step();
  }
  get colliderCount(): number {
    return this.ids.size;
  }
  movePlayer(delta: Vector3): void {
    if (delta.y > 0) this.controller.disableSnapToGround();
    else this.controller.enableSnapToGround(this.snap);
    if (this.grounded && delta.y <= 0)
      this.controller.enableAutostep(this.stepHeight, this.stepWidth, false);
    else this.controller.disableAutostep();
    this.controller.computeColliderMovement(this.capsule, delta);
    const movement = this.controller.computedMovement();
    this.grounded = this.controller.computedGrounded();
    this.ceiling = delta.y > 0 && movement.y < delta.y - 0.001;
    const position = this.player.translation();
    this.nextPosition.x = position.x + movement.x;
    this.nextPosition.y = position.y + movement.y;
    this.nextPosition.z = position.z + movement.z;
    this.player.setNextKinematicTranslation(this.nextPosition);
  }
  /** Keep feet fixed; expanding is rejected under any overhang. */
  setCrouched(value: boolean): boolean {
    if (value === this.crouched) return this.crouched;
    if (
      !value &&
      this.world.intersectionWithShape(
        this.player.translation(),
        this.identity,
        this.standingShape,
        undefined,
        undefined,
        this.capsule,
      )
    )
      return true;
    this.crouched = value;
    this.capsule.setShape(value ? this.crouchingShape : this.standingShape);
    this.capsule.setTranslationWrtParent({ x: 0, y: value ? -this.crouchOffset : 0, z: 0 });
    this.world.propagateModifiedBodyPositionsToColliders();
    return this.crouched;
  }
  /** Sweep a camera volume, so the near plane cannot pass corners as a point ray can. */
  clipCamera = (
    origin: Vector3,
    desired: Vector3,
    output: { x: number; y: number; z: number },
  ): void => {
    const direction = this.cameraDirection;
    direction.x = desired.x - origin.x;
    direction.y = desired.y - origin.y;
    direction.z = desired.z - origin.z;
    const hit = this.world.castShape(
      origin,
      this.identity,
      direction,
      this.cameraShape,
      0,
      1,
      true,
      undefined,
      undefined,
      this.capsule,
    );
    const fraction = hit ? Math.max(0, hit.time_of_impact - 0.01) : 1;
    output.x = origin.x + direction.x * fraction;
    output.y = origin.y + direction.y * fraction;
    output.z = origin.z + direction.z * fraction;
  };
  moveDoor(id: string, position: Vector3): void {
    this.bodies.get(id)?.setNextKinematicTranslation(position);
  }
  readPosition(id: string, output: { x: number; y: number; z: number }): void {
    const position = this.bodies.get(id)?.translation();
    if (position) {
      output.x = position.x;
      output.y = position.y;
      output.z = position.z;
    }
  }
  remove(id: string): void {
    const body = this.bodies.get(id);
    if (!body) return;
    this.ids.delete(body.collider(0).handle);
    this.world.removeRigidBody(body);
    this.bodies.delete(id);
  }
  private cast(origin: Vector3, direction: Vector3, maxDistance: number) {
    Object.assign(this.ray.origin, origin);
    Object.assign(this.ray.dir, direction);
    return this.world.castRay(this.ray, maxDistance, true, undefined, undefined, this.capsule);
  }
  trace(origin: Vector3, direction: Vector3, maxDistance: number): string | null {
    const hit = this.cast(origin, direction, maxDistance);
    return hit ? (this.ids.get(hit.collider.handle) ?? null) : null;
  }
  raycast(origin: Vector3, direction: Vector3, maxDistance: number): Vector3 | null {
    const hit = this.cast(origin, direction, maxDistance);
    return hit ? this.ray.pointAt(hit.timeOfImpact) : null;
  }
  step(seconds: number): void {
    this.world.timestep = seconds;
    this.world.step();
  }
  debug() {
    return this.world.debugRender();
  }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.world.removeCharacterController(this.controller);
    this.world.free();
    this.bodies.clear();
    this.ids.clear();
  }
}
