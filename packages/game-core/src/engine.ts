import { FixedStepRunner, type StepResult } from './index.js';
import type { SimulationConfig, Vector3 } from '@da-hanh/shared';

export type EntityKind = 'solid' | 'door' | 'door-switch' | 'pickup' | 'start' | 'end' | 'player';
export type Triple = readonly [number, number, number];
export interface EntityDefinition {
  readonly id: string;
  readonly kind: EntityKind;
  readonly position: Triple;
  readonly size: Triple;
  readonly color: string;
}
export interface PrototypeDefinition {
  readonly speed: number;
  readonly reach: number;
  readonly gravity: number;
  readonly doorSpeed: number;
  readonly doorLift: number;
  readonly eyeOffset: number;
  readonly playerRadius: number;
  readonly playerHalfHeight: number;
  readonly entities: readonly EntityDefinition[];
}
export interface Entity {
  readonly definition: EntityDefinition;
  readonly position: { x: number; y: number; z: number };
  readonly previous: { x: number; y: number; z: number };
  active: boolean;
}
/** Stable objects reused by simulation and rendering. Removed entities cannot be targeted. */
export class EntityRegistry {
  readonly entities = new Map<string, Entity>();
  constructor(definitions: readonly EntityDefinition[]) {
    for (const definition of definitions) {
      if (this.entities.has(definition.id)) throw new Error('Duplicate entity ID');
      const [x, y, z] = definition.position;
      this.entities.set(definition.id, {
        definition,
        position: { x, y, z },
        previous: { x, y, z },
        active: true,
      });
    }
  }
  require(id: string): Entity {
    const entity = this.entities.get(id);
    if (!entity) throw new Error(`Unknown entity: ${id}`);
    return entity;
  }
  get count(): number {
    let count = 0;
    for (const entity of this.entities.values()) if (entity.active) count++;
    return count;
  }
  dispose(): void {
    this.entities.clear();
  }
}
export interface EngineInput {
  moveX: number;
  moveZ: number;
  yaw: number;
  pitch: number;
  interact: boolean;
}
export interface EnginePhysics {
  movePlayer(delta: Vector3): void;
  readPosition(id: string, output: { x: number; y: number; z: number }): void;
  moveDoor(id: string, position: Vector3): void;
  remove(id: string): void;
  trace(origin: Vector3, direction: Vector3, reach: number): string | null;
  step(seconds: number): void;
}
export type PrototypeEvent = 'door' | 'pickup' | 'blocked' | 'finish';
export class InteractionSystem {
  target: string | null = null;
  private readonly origin = { x: 0, y: 0, z: 0 };
  private readonly direction = { x: 0, y: 0, z: -1 };
  constructor(
    private readonly registry: EntityRegistry,
    private readonly physics: EnginePhysics,
    private readonly config: PrototypeDefinition,
  ) {}
  update(player: Entity, input: EngineInput): void {
    this.origin.x = player.position.x;
    this.origin.y = player.position.y + this.config.eyeOffset;
    this.origin.z = player.position.z;
    const cosPitch = Math.cos(input.pitch);
    this.direction.x = -Math.sin(input.yaw) * cosPitch;
    this.direction.y = Math.sin(input.pitch);
    this.direction.z = -Math.cos(input.yaw) * cosPitch;
    const id = this.physics.trace(this.origin, this.direction, this.config.reach);
    const candidate = id ? this.registry.entities.get(id) : undefined;
    this.target =
      candidate?.active &&
      (candidate.definition.kind === 'door' ||
        candidate.definition.kind === 'door-switch' ||
        candidate.definition.kind === 'pickup' ||
        candidate.definition.kind === 'end')
        ? id
        : null;
  }
}
/** Technical sandbox only: no mission state, reward, inventory or network authority. */
export class PrototypeSimulation {
  readonly registry: EntityRegistry;
  readonly interaction: InteractionSystem;
  readonly player: Entity;
  readonly door: Entity;
  collected = false;
  completed = false;
  doorOpen = false;
  time = 0;
  private verticalSpeed = 0;
  private readonly movement = { x: 0, y: 0, z: 0 };
  constructor(
    readonly config: PrototypeDefinition,
    private readonly physics: EnginePhysics,
    private readonly emit: (event: PrototypeEvent) => void,
  ) {
    this.registry = new EntityRegistry(config.entities);
    this.player = this.registry.require('player');
    this.door = this.registry.require('door');
    this.interaction = new InteractionSystem(this.registry, physics, config);
  }
  step(seconds: number, input: EngineInput): void {
    if (this.completed) {
      input.interact = false;
      return;
    }
    this.time += seconds;
    for (const entity of this.registry.entities.values()) {
      entity.previous.x = entity.position.x;
      entity.previous.y = entity.position.y;
      entity.previous.z = entity.position.z;
    }
    const length = Math.max(1, Math.hypot(input.moveX, input.moveZ));
    const speed = (this.config.speed * seconds) / length;
    this.movement.x =
      (input.moveX * Math.cos(input.yaw) + input.moveZ * Math.sin(input.yaw)) * speed;
    this.movement.z =
      (-input.moveX * Math.sin(input.yaw) + input.moveZ * Math.cos(input.yaw)) * speed;
    this.verticalSpeed = Math.max(-12, this.verticalSpeed - this.config.gravity * seconds);
    this.movement.y = this.verticalSpeed * seconds;
    this.physics.movePlayer(this.movement);
    // A sliding door reopens before it can close onto a player in the aperture.
    if (
      !this.doorOpen &&
      this.door.position.y > this.door.definition.position[1] + 0.001 &&
      Math.abs(this.player.position.x - this.door.position.x) < 1.15 &&
      Math.abs(this.player.position.z - this.door.position.z) < 0.8
    )
      this.doorOpen = true;
    const targetY = this.door.definition.position[1] + (this.doorOpen ? this.config.doorLift : 0);
    this.door.position.y +=
      Math.sign(targetY - this.door.position.y) *
      Math.min(Math.abs(targetY - this.door.position.y), this.config.doorSpeed * seconds);
    this.physics.moveDoor(this.door.definition.id, this.door.position);
    this.physics.step(seconds);
    const oldY = this.player.position.y;
    this.physics.readPosition('player', this.player.position);
    if (this.player.position.y >= oldY - 0.001) this.verticalSpeed = 0;
    this.interaction.update(this.player, input);
    if (input.interact) {
      input.interact = false;
      // Always use the current fixed-tick raycast, never a stale UI candidate.
      const entity = this.interaction.target
        ? this.registry.require(this.interaction.target)
        : null;
      if (entity?.definition.kind === 'door' || entity?.definition.kind === 'door-switch') {
        this.doorOpen = !this.doorOpen;
        this.emit('door');
      }
      if (entity?.definition.kind === 'pickup') {
        entity.active = false;
        this.physics.remove(entity.definition.id);
        this.collected = true;
        this.interaction.target = null;
        this.emit('pickup');
      }
      if (entity?.definition.kind === 'end') {
        if (this.collected) {
          this.completed = true;
          this.emit('finish');
        } else this.emit('blocked');
      }
    }
  }
}
/** One render clock feeds bounded fixed ticks; renderer receives interpolation alpha. */
export class GameLoop {
  private readonly runner: FixedStepRunner;
  private readonly result: StepResult = { steps: 0, alpha: 0, droppedSeconds: 0 };
  paused = false;
  droppedSeconds = 0;
  constructor(config: SimulationConfig, update: (seconds: number) => void) {
    this.runner = new FixedStepRunner(config, update);
  }
  advance(delta: number): number {
    if (this.paused) return 1;
    this.runner.advance(delta, this.result);
    this.droppedSeconds += this.result.droppedSeconds;
    return this.result.alpha;
  }
  setPaused(value: boolean): void {
    this.paused = value;
    this.runner.reset();
  }
}
