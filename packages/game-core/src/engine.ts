import { FixedStepRunner, type StepResult } from './index.js';
import type { SimulationConfig, Vector3 } from '@da-hanh/shared';
import {
  PlayerController,
  type PlayerConfig,
  type PlayerInput,
  type PlayerGround,
} from './player.js';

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
  readonly controller: PlayerConfig;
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
export type EngineInput = PlayerInput;
export interface EnginePhysics extends PlayerGround {
  movePlayer(delta: Vector3): void;
  readPosition(id: string, output: { x: number; y: number; z: number }): void;
  moveDoor(id: string, position: Vector3): void;
  remove(id: string): void;
  trace(origin: Vector3, direction: Vector3, reach: number): string | null;
  step(seconds: number): void;
}
export type PrototypeEvent = 'door' | 'pickup' | 'blocked' | 'finish' | 'footstep';
export class InteractionSystem {
  target: string | null = null;
  private readonly origin = { x: 0, y: 0, z: 0 };
  private readonly direction = { x: 0, y: 0, z: -1 };
  constructor(
    private readonly registry: EntityRegistry,
    private readonly physics: EnginePhysics,
    private readonly config: PrototypeDefinition,
  ) {}
  update(player: Entity, input: EngineInput, eyeOffset = this.config.eyeOffset): void {
    this.origin.x = player.position.x;
    this.origin.y = player.position.y + eyeOffset;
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
  readonly controller: PlayerController;
  collected = false;
  completed = false;
  doorOpen = false;
  time = 0;
  constructor(
    readonly config: PrototypeDefinition,
    private readonly physics: EnginePhysics,
    private readonly emit: (event: PrototypeEvent) => void,
  ) {
    this.registry = new EntityRegistry(config.entities);
    this.player = this.registry.require('player');
    this.door = this.registry.require('door');
    this.controller = new PlayerController(config.controller, config.gravity);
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
    this.physics.movePlayer(this.controller.prepare(seconds, input, this.physics));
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
    this.physics.readPosition('player', this.player.position);
    this.controller.resolve(
      this.physics,
      Math.hypot(
        this.player.position.x - this.player.previous.x,
        this.player.position.z - this.player.previous.z,
      ),
    );
    if (this.controller.footstep) this.emit('footstep');
    this.interaction.update(this.player, input, this.eyeOffset);
    if (input.interact) {
      input.interact = false;
      // Always use the current fixed-tick raycast, never a stale UI candidate.
      const entity = this.interaction.target
        ? this.registry.require(this.interaction.target)
        : null;
      if (!entity || !this.controller.beginInteraction()) return;
      if (entity?.definition.kind === 'door' || entity?.definition.kind === 'door-switch') {
        this.doorOpen = !this.doorOpen;
        this.emit('door');
      }
      if (entity?.definition.kind === 'pickup') {
        entity.active = false;
        this.physics.remove(entity.definition.id);
        this.collected = true;
        this.controller.setActivity({ carrying: true });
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
  get eyeOffset(): number {
    return (
      this.config.eyeOffset -
      (this.controller.crouched
        ? 2 * (this.config.playerHalfHeight - this.config.controller.crouchHalfHeight)
        : 0)
    );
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
