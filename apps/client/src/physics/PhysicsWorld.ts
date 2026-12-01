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
  constructor(config: PrototypeDefinition) {
    this.world = new RAPIER.World({ x: 0, y: -config.gravity, z: 0 });
    this.controller = this.world.createCharacterController(0.015);
    this.controller.setSlideEnabled(true);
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
    this.controller.computeColliderMovement(this.capsule, delta);
    const movement = this.controller.computedMovement();
    const position = this.player.translation();
    this.nextPosition.x = position.x + movement.x;
    this.nextPosition.y = position.y + movement.y;
    this.nextPosition.z = position.z + movement.z;
    this.player.setNextKinematicTranslation(this.nextPosition);
  }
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
