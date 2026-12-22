import RAPIER from '@dimforge/rapier3d-compat';
import { audit, auditEnabled } from '../performance/frame-observations.js';
import type {
  EnginePhysics,
  EntityDefinition,
  PhysicsPort,
  PrototypeDefinition,
  ObjectPose,
  Placement,
} from '@da-hanh/game-core';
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
  private readonly cargo = new Map<
    string,
    { shape: RAPIER.Cuboid; query: RAPIER.Cuboid; weight: number; half: Vector3 }
  >();
  private readonly carryTargets = new Map<string, Vector3>();
  private readonly held = new Set<string>();
  private readonly impacts = new Map<string, number>();
  private readonly velocities = new Map<string, Vector3>();
  private readonly events = new RAPIER.EventQueue(true);
  private readonly tuning: PrototypeDefinition['objects'];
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
  private readonly cameraBounds: { minX: number; maxX: number; minZ: number; maxZ: number } | null;
  constructor(config: PrototypeDefinition) {
    this.tuning = config.objects;
    const tuning = config.controller;
    this.standingShape = new RAPIER.Capsule(config.playerHalfHeight, config.playerRadius);
    this.crouchingShape = new RAPIER.Capsule(tuning.crouchHalfHeight, config.playerRadius);
    this.cameraShape = new RAPIER.Ball(tuning.cameraRadius);
    // The static map footprint comes from the same data as its colliders.
    // Doors and movable cargo must never enlarge the camera's permitted area.
    const architecture = config.entities.filter(
      (entity) => entity.kind === 'solid' && !entity.cargo,
    );
    this.cameraBounds = architecture.length
      ? {
          minX:
            Math.min(...architecture.map((e) => e.position[0] - e.size[0] / 2)) +
            tuning.cameraRadius,
          maxX:
            Math.max(...architecture.map((e) => e.position[0] + e.size[0] / 2)) -
            tuning.cameraRadius,
          minZ:
            Math.min(...architecture.map((e) => e.position[2] - e.size[2] / 2)) +
            tuning.cameraRadius,
          maxZ:
            Math.max(...architecture.map((e) => e.position[2] + e.size[2] / 2)) -
            tuning.cameraRadius,
        }
      : null;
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
          : entity.cargo
            ? RAPIER.RigidBodyDesc.dynamic()
                .setCcdEnabled(true)
                .setLinearDamping(0.6)
                .setAngularDamping(4)
            : RAPIER.RigidBodyDesc.fixed()
        ).setTranslation(x, y, z),
      );
      const shape =
        entity.kind === 'player'
          ? RAPIER.ColliderDesc.capsule(config.playerHalfHeight, config.playerRadius)
          : RAPIER.ColliderDesc.cuboid(entity.size[0] / 2, entity.size[1] / 2, entity.size[2] / 2);
      if (entity.cargo) {
        shape
          .setMass(entity.cargo.weight)
          .setFriction(0.8)
          .setRestitution(0.08)
          .setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS);
        const [hx, hy, hz] = entity.size.map((v) => v / 2) as [number, number, number];
        this.cargo.set(entity.id, {
          shape: new RAPIER.Cuboid(hx, hy, hz),
          query: new RAPIER.Cuboid(
            Math.max(0.01, hx - 0.025),
            Math.max(0.01, hy - 0.025),
            Math.max(0.01, hz - 0.025),
          ),
          weight: entity.cargo.weight,
          half: { x: hx, y: hy, z: hz },
        });
      }
      // Group 1: character, group 2: architecture, group 4: cargo.
      shape.setCollisionGroups(
        entity.kind === 'player' ? 0x00010006 : entity.cargo ? 0x00040007 : 0x00020007,
      );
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
    this.controller.computeColliderMovement(
      this.capsule,
      delta,
      undefined,
      this.capsule.collisionGroups(),
      (collider) => !this.held.has(this.ids.get(collider.handle) ?? ''),
    );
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
    const bounds = this.cameraBounds;
    const x = bounds ? Math.max(bounds.minX, Math.min(bounds.maxX, desired.x)) : desired.x;
    const z = bounds ? Math.max(bounds.minZ, Math.min(bounds.maxZ, desired.z)) : desired.z;
    direction.x = x - origin.x;
    direction.y = desired.y - origin.y;
    direction.z = z - origin.z;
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
      undefined,
      (collider) => !this.held.has(this.ids.get(collider.handle) ?? ''),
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
    this.cargo.delete(id);
    this.held.delete(id);
    this.carryTargets.delete(id);
    this.impacts.delete(id);
    this.velocities.delete(id);
  }
  private cast(origin: Vector3, direction: Vector3, maxDistance: number, exclude?: string) {
    Object.assign(this.ray.origin, origin);
    Object.assign(this.ray.dir, direction);
    return this.world.castRay(
      this.ray,
      maxDistance,
      true,
      undefined,
      undefined,
      this.capsule,
      undefined,
      (c) => this.ids.get(c.handle) !== exclude,
    );
  }
  trace(origin: Vector3, direction: Vector3, maxDistance: number, exclude?: string): string | null {
    const hit = this.cast(origin, direction, maxDistance, exclude);
    return hit ? (this.ids.get(hit.collider.handle) ?? null) : null;
  }
  /** Shared world geometry for Lite LOS/navigation. Markers and loot are not opaque architecture. */
  private architecture = (collider: RAPIER.Collider): boolean => {
    const id = this.ids.get(collider.handle) ?? '';
    return (
      !['loot.', 'hide.', 'switch.'].some((prefix) => id.startsWith(prefix)) &&
      id !== 'exit' &&
      id !== 'player'
    );
  };
  lineOfSight(from: Vector3, to: Vector3, ignore?: string): boolean {
    const length = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
    if (length < 0.001) return true;
    const ray = new RAPIER.Ray(from, {
      x: (to.x - from.x) / length,
      y: (to.y - from.y) / length,
      z: (to.z - from.z) / length,
    });
    return !this.world.castRay(
      ray,
      Math.max(0, length - 0.02),
      true,
      undefined,
      undefined,
      this.capsule,
      undefined,
      (c) => this.architecture(c) && this.ids.get(c.handle) !== ignore,
    );
  }
  segmentClear(
    from: { x: number; z: number },
    to: { x: number; z: number },
    radius: number,
    height: number,
  ): boolean {
    const shape = new RAPIER.Cuboid(radius, height / 2, radius);
    const origin = { ...from, y: height / 2 + 0.05 };
    if (
      this.world.intersectionWithShape(
        origin,
        this.identity,
        shape,
        undefined,
        undefined,
        this.capsule,
        undefined,
        this.architecture,
      )
    )
      return false;
    return !this.world.castShape(
      origin,
      this.identity,
      { x: to.x - from.x, y: 0, z: to.z - from.z },
      shape,
      0,
      1,
      true,
      undefined,
      undefined,
      this.capsule,
      undefined,
      this.architecture,
    );
  }
  /** Validated static pickup socket used for dropping Lite bag items. */
  addStaticFixture(definition: EntityDefinition): boolean {
    if (this.disposed || this.bodies.has(definition.id) || definition.kind !== 'solid')
      return false;
    const [x, y, z] = definition.position,
      [sx, sy, sz] = definition.size;
    const origin = { x, y, z },
      shape = new RAPIER.Cuboid(sx / 2, sy / 2, sz / 2);
    if (this.world.intersectionWithShape(origin, this.identity, shape)) return false;
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z));
    const collider = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(sx / 2, sy / 2, sz / 2).setCollisionGroups(0x00020007),
      body,
    );
    this.bodies.set(definition.id, body);
    this.ids.set(collider.handle, definition.id);
    this.world.propagateModifiedBodyPositionsToColliders();
    return true;
  }
  raycast(origin: Vector3, direction: Vector3, maxDistance: number): Vector3 | null {
    const hit = this.cast(origin, direction, maxDistance);
    return hit ? this.ray.pointAt(hit.timeOfImpact) : null;
  }
  readObject(id: string, pose: ObjectPose): boolean {
    const body = this.bodies.get(id);
    if (!body || !this.cargo.has(id)) return false;
    Object.assign(pose.position, body.translation());
    Object.assign(pose.rotation, body.rotation());
    return true;
  }
  setHeld(id: string, held: boolean): void {
    const body = this.bodies.get(id);
    if (!body) return;
    if (held) this.held.add(id);
    else {
      this.held.delete(id);
      this.carryTargets.delete(id);
    }
    body.setGravityScale(held ? 0 : 1, true);
    body.collider(0).setCollisionGroups(held ? 0x00040006 : 0x00040007);
  }
  releaseObject(id: string): void {
    const body = this.bodies.get(id);
    if (!body) return;
    body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }
  private objectFilter = (id: string) => (c: RAPIER.Collider) => {
    const other = this.ids.get(c.handle);
    return other !== id && other !== 'player';
  };
  driveObject(id: string, target: Vector3, yaw: number, seconds: number): boolean {
    const body = this.bodies.get(id),
      cargo = this.cargo.get(id);
    if (!body || !cargo) return false;
    const p = body.translation(),
      v = body.linvel(),
      t = this.tuning;
    const previous = this.carryTargets.get(id);
    const targetVelocity = previous
      ? {
          x: (target.x - previous.x) / seconds,
          y: (target.y - previous.y) / seconds,
          z: (target.z - previous.z) / seconds,
        }
      : { x: 0, y: 0, z: 0 };
    const targetSpeed = Math.min(
      1,
      t.maxSpeed /
        Math.max(0.001, Math.hypot(targetVelocity.x, targetVelocity.y, targetVelocity.z)),
    );
    this.carryTargets.set(id, { ...target });
    const acceleration = {
      x: (target.x - p.x) * t.spring + (targetVelocity.x * targetSpeed - v.x) * t.damping,
      y: (target.y - p.y) * t.spring + (targetVelocity.y * targetSpeed - v.y) * t.damping,
      z: (target.z - p.z) * t.spring + (targetVelocity.z * targetSpeed - v.z) * t.damping,
    };
    const factor = Math.min(
      1,
      t.maxAcceleration /
        Math.max(0.001, Math.hypot(acceleration.x, acceleration.y, acceleration.z)),
    );
    const velocity = {
      x: v.x + acceleration.x * factor * seconds,
      y: v.y + acceleration.y * factor * seconds,
      z: v.z + acceleration.z * factor * seconds,
    };
    const speedFactor = Math.min(
      1,
      t.maxSpeed / Math.max(0.001, Math.hypot(velocity.x, velocity.y, velocity.z)),
    );
    velocity.x *= speedFactor;
    velocity.y *= speedFactor;
    velocity.z *= speedFactor;
    const hit = this.world.castShape(
      p,
      body.rotation(),
      velocity,
      cargo.query,
      0.015,
      seconds,
      true,
      undefined,
      undefined,
      body.collider(0),
      undefined,
      this.objectFilter(id),
    );
    const travel = hit ? Math.max(0, hit.time_of_impact / seconds - 0.02) : 1;
    velocity.x *= travel;
    velocity.y *= travel;
    velocity.z *= travel;
    body.setLinvel(velocity, true);
    const q = body.rotation();
    const currentYaw = Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.z * q.z));
    const delta = Math.atan2(Math.sin(yaw - currentYaw), Math.cos(yaw - currentYaw));
    const nextYaw =
      currentYaw +
      Math.max(-t.maxAngularSpeed * seconds, Math.min(t.maxAngularSpeed * seconds, delta));
    const next = { x: 0, y: Math.sin(nextYaw / 2), z: 0, w: Math.cos(nextYaw / 2) };
    // Small fixed-tick yaw steps and a conservative swept rotation envelope prevent corner clipping.
    const envelope = new RAPIER.Cuboid(
      cargo.half.x + cargo.half.z * Math.abs(Math.sin(nextYaw - currentYaw)),
      cargo.half.y,
      cargo.half.z + cargo.half.x * Math.abs(Math.sin(nextYaw - currentYaw)),
    );
    const blockedRotation = this.world.intersectionWithShape(
      p,
      q,
      envelope,
      undefined,
      undefined,
      body.collider(0),
      undefined,
      this.objectFilter(id),
    );
    body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    if (!blockedRotation && this.isObjectClear(id, { position: p, rotation: next }))
      body.setRotation(next, true);
    return !hit;
  }
  isObjectClear(id: string, pose: ObjectPose): boolean {
    const body = this.bodies.get(id),
      cargo = this.cargo.get(id);
    return Boolean(
      body &&
      cargo &&
      !this.world.intersectionWithShape(
        pose.position,
        pose.rotation,
        cargo.query,
        undefined,
        undefined,
        body.collider(0),
        undefined,
        this.objectFilter(id),
      ),
    );
  }
  placement(
    id: string,
    origin: Vector3,
    direction: Vector3,
    yaw: number,
    reach: number,
  ): Placement | null {
    const body = this.bodies.get(id),
      cargo = this.cargo.get(id);
    if (!body || !cargo) return null;
    Object.assign(this.ray.origin, origin);
    Object.assign(this.ray.dir, direction);
    const hit = this.world.castRayAndGetNormal(
      this.ray,
      reach,
      true,
      undefined,
      undefined,
      this.capsule,
      undefined,
      (c) => this.ids.get(c.handle) !== id,
    );
    if (!hit) return null;
    const point = this.ray.pointAt(hit.timeOfImpact);
    const pose: Placement = {
      position: { x: point.x, y: point.y + cargo.half.y + 0.02, z: point.z },
      rotation: { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) },
      valid: hit.normal.y > 0.9,
    };
    pose.valid &&= this.isObjectClear(id, pose);
    // Check support under all four corners: no balancing a wide crate on a tiny ledge.
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        const lx = x * cargo.half.x * 0.9,
          lz = z * cargo.half.z * 0.9;
        const support = new RAPIER.Ray(
          {
            x: point.x + lx * Math.cos(yaw) + lz * Math.sin(yaw),
            y: point.y + 0.06,
            z: point.z - lx * Math.sin(yaw) + lz * Math.cos(yaw),
          },
          { x: 0, y: -1, z: 0 },
        );
        const floor = this.world.castRay(
          support,
          0.14,
          true,
          undefined,
          undefined,
          body.collider(0),
          undefined,
          (c) =>
            this.ids.get(c.handle) !== 'player' && !this.cargo.has(this.ids.get(c.handle) ?? ''),
        );
        if (!floor) pose.valid = false;
      }
    const p = body.translation();
    const path = { x: pose.position.x - p.x, y: pose.position.y - p.y, z: pose.position.z - p.z };
    if (
      this.world.castShape(
        p,
        body.rotation(),
        path,
        cargo.query,
        0,
        1,
        true,
        undefined,
        undefined,
        body.collider(0),
        undefined,
        this.objectFilter(id),
      )
    )
      pose.valid = false;
    // Also forbid placing into the actor capsule.
    if (
      this.world.intersectionWithShape(
        pose.position,
        pose.rotation,
        cargo.query,
        undefined,
        undefined,
        body.collider(0),
      )
    )
      pose.valid = false;
    return pose;
  }
  placeObject(id: string, pose: ObjectPose): boolean {
    if (!this.isObjectClear(id, pose)) return false;
    const body = this.bodies.get(id)!;
    body.setTranslation(pose.position, true);
    body.setRotation(pose.rotation, true);
    this.releaseObject(id);
    this.world.propagateModifiedBodyPositionsToColliders();
    return true;
  }
  recoverObject(id: string, pose: ObjectPose): boolean {
    const body = this.bodies.get(id),
      cargo = this.cargo.get(id);
    if (!body || !cargo) return false;
    if (
      this.world.intersectionWithShape(
        pose.position,
        pose.rotation,
        cargo.query,
        undefined,
        undefined,
        body.collider(0),
      )
    ) {
      body.setGravityScale(0, true);
      this.releaseObject(id);
      return false;
    }
    const placed = this.placeObject(id, pose);
    if (placed) this.setHeld(id, false);
    return placed;
  }
  restoreArtifact(definition: EntityDefinition, position: Vector3): boolean {
    if (!definition.cargo || this.bodies.has(definition.id)) return false;
    const [hx, hy, hz] = definition.size.map((n) => n / 2) as [number, number, number];
    const query = new RAPIER.Cuboid(
      Math.max(0.01, hx - 0.025),
      Math.max(0.01, hy - 0.025),
      Math.max(0.01, hz - 0.025),
    );
    if (this.world.intersectionWithShape(position, this.identity, query)) return false;
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(position.x, position.y, position.z)
        .setCcdEnabled(true)
        .setLinearDamping(0.6)
        .setAngularDamping(4),
    );
    const collider = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(hx, hy, hz)
        .setMass(definition.cargo.weight)
        .setFriction(0.8)
        .setRestitution(0.08)
        .setCollisionGroups(0x00040007)
        .setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS),
      body,
    );
    this.bodies.set(definition.id, body);
    this.ids.set(collider.handle, definition.id);
    this.cargo.set(definition.id, {
      shape: new RAPIER.Cuboid(hx, hy, hz),
      query,
      weight: definition.cargo.weight,
      half: { x: hx, y: hy, z: hz },
    });
    this.world.propagateModifiedBodyPositionsToColliders();
    return true;
  }
  setArtifactWeight(id: string, weight: number): void {
    const body = this.bodies.get(id),
      cargo = this.cargo.get(id);
    if (!body || !cargo || !Number.isFinite(weight) || weight <= 0) return;
    cargo.weight = weight;
    body.collider(0).setMass(weight);
    body.recomputeMassPropertiesFromColliders();
  }
  /** Conservative same-floor sweep, including support at every corner. Teleports use
   * the same path restriction so they cannot skip a wall, closed door or locked region. */
  moveArtifact(id: string, target: Vector3): boolean {
    const body = this.bodies.get(id),
      cargo = this.cargo.get(id);
    if (!body || !cargo || this.held.has(id)) return false;
    const from = body.translation();
    if (Math.abs(from.y - target.y) > 0.1) return false;
    if (
      ![target.x, target.y, target.z].every(
        (v, i) =>
          Number.isFinite(v) && v >= this.tuning.boundsMin[i]! && v <= this.tuning.boundsMax[i]!,
      )
    )
      return false;
    const path = { x: target.x - from.x, y: target.y - from.y, z: target.z - from.z };
    if (
      this.world.castShape(
        from,
        body.rotation(),
        path,
        cargo.query,
        0.01,
        1,
        true,
        undefined,
        undefined,
        body.collider(0),
        undefined,
        this.objectFilter(id),
      )
    )
      return false;
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        const ray = new RAPIER.Ray(
          {
            x: target.x + x * cargo.half.x * 0.9,
            y: target.y,
            z: target.z + z * cargo.half.z * 0.9,
          },
          { x: 0, y: -1, z: 0 },
        );
        if (
          !this.world.castRay(
            ray,
            cargo.half.y + 0.12,
            true,
            undefined,
            undefined,
            body.collider(0),
            undefined,
            (c) =>
              this.ids.get(c.handle) !== 'player' && !this.cargo.has(this.ids.get(c.handle) ?? ''),
          )
        )
          return false;
      }
    return this.placeObject(id, { position: { ...target }, rotation: body.rotation() });
  }
  impactSpeed(id: string): number {
    const impact = this.impacts.get(id) ?? 0;
    this.impacts.delete(id);
    return impact;
  }
  step(seconds: number): void {
    const start = auditEnabled ? performance.now() : 0;
    for (const [id, body] of this.bodies) this.velocities.set(id, body.linvel());
    this.world.timestep = seconds;
    this.world.step(this.events);
    this.events.drainContactForceEvents((event) => {
      const a = this.ids.get(event.collider1()),
        b = this.ids.get(event.collider2());
      if (!a || !b || a === 'player' || b === 'player') return;
      const va = this.velocities.get(a)!,
        vb = this.velocities.get(b)!,
        n = event.maxForceDirection();
      const speed = Math.abs((va.x - vb.x) * n.x + (va.y - vb.y) * n.y + (va.z - vb.z) * n.z);
      for (const id of [a, b])
        if (this.cargo.has(id)) this.impacts.set(id, Math.max(this.impacts.get(id) ?? 0, speed));
    });
    if (auditEnabled) audit.record('physicsStepMs', performance.now() - start);
  }
  debug() {
    return this.world.debugRender();
  }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.world.removeCharacterController(this.controller);
    this.world.free();
    this.events.free();
    this.cargo.clear();
    this.held.clear();
    this.carryTargets.clear();
    this.impacts.clear();
    this.velocities.clear();
    this.bodies.clear();
    this.ids.clear();
  }
}
