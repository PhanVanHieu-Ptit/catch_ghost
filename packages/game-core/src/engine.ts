import { InteractionRegistry, InteractionDetector, type InteractionOption } from './interaction.js';
import {
  PhysicsObjectSystem,
  type CargoDefinition,
  type ObjectTuning,
  type ObjectPhysics,
  type Carrier,
} from './objects.js';
import { FixedStepRunner, type StepResult } from './index.js';
import type { SimulationConfig, Vector3 } from '@da-hanh/shared';
import {
  PlayerController,
  type PlayerConfig,
  type PlayerInput,
  type PlayerGround,
} from './player.js';

export type EntityKind =
  'solid' | 'door' | 'door-switch' | 'pickup' | 'device' | 'start' | 'end' | 'player';
export type Triple = readonly [number, number, number];
export interface EntityDefinition {
  readonly id: string;
  readonly kind: EntityKind;
  readonly position: Triple;
  readonly size: Triple;
  readonly color: string;
  readonly audioSurface?: 'concrete' | 'metal' | 'wood' | 'water' | undefined;
  readonly emissive?: string;
  readonly artifactRules?: { readonly inspect: boolean; readonly pickup: boolean };
  readonly cargo?: CargoDefinition | undefined;
  readonly device?: { readonly battery: number; readonly useCost: number } | undefined;
}
export interface PrototypeDefinition {
  readonly controller: PlayerConfig;
  readonly objects: ObjectTuning;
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
  readonly rotation: { x: number; y: number; z: number; w: number };
  readonly previousRotation: { x: number; y: number; z: number; w: number };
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
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        previousRotation: { x: 0, y: 0, z: 0, w: 1 },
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
export interface EngineInput extends PlayerInput {
  drop?: boolean;
  place?: boolean;
  rotate?: boolean;
  rotateBack?: boolean;
  inspect?: boolean;
  use?: boolean;
}
export interface EnginePhysics extends PlayerGround, ObjectPhysics {
  movePlayer(delta: Vector3): void;
  readPosition(id: string, output: { x: number; y: number; z: number }): void;
  moveDoor(id: string, position: Vector3): void;
  remove(id: string): void;
  trace(origin: Vector3, direction: Vector3, reach: number, exclude?: string): string | null;
  step(seconds: number): void;
}
export type PrototypeEvent =
  | 'door'
  | 'pickup'
  | 'blocked'
  | 'finish'
  | 'footstep'
  | 'drop'
  | 'place'
  | 'inspect'
  | 'use'
  | 'recovery'
  | 'damage';
/** Technical sandbox only: no mission state, reward, inventory or network authority. */
export class PrototypeSimulation {
  readonly registry: EntityRegistry;
  readonly interaction: InteractionDetector;
  readonly interactables = new InteractionRegistry();
  readonly objects: PhysicsObjectSystem;
  readonly carrier: Carrier;
  readonly devices = new Map<
    string,
    { battery: number; uses: number; readings: { id: string; durability: number }[] }
  >();
  finishAction: ((actor: string) => boolean) | undefined;
  inspected: string | null = null;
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
    this.objects = new PhysicsObjectSystem(config.objects, physics, config.reach, emit);
    this.carrier = {
      id: 'player',
      position: this.player.position,
      yaw: 0,
      pitch: 0,
      eyeOffset: config.eyeOffset,
      baseLoad: 0,
      hardLoad: config.controller.hardLoad,
      active: true,
    };
    this.objects.actors.set('player', this.carrier);
    this.interaction = new InteractionDetector(this.interactables, physics, config.reach);
    for (const entity of this.registry.entities.values()) {
      const def = entity.definition;
      if (def.cargo) this.objects.register(def.id, def.cargo, entity.position);
      if (def.device)
        this.devices.set(def.id, { battery: def.device.battery, uses: 0, readings: [] });
      if (!['pickup', 'door', 'door-switch', 'device', 'end'].includes(def.kind)) continue;
      this.interactables.register({
        id: def.id,
        isActive: () => entity.active,
        options: (actor) => {
          const options: InteractionOption[] = [];
          if (def.cargo && (def.artifactRules?.pickup ?? true))
            options.push({
              action: this.objects.objects.get(def.id)?.owners.size ? 'join' : 'pickup',
              priority: 50,
              disabled: this.objects.pickupReason(actor, def.id),
            });
          if (def.cargo && (def.artifactRules?.inspect ?? true))
            options.push({ action: 'inspect', priority: 10, disabled: null });
          if (def.kind === 'door' || def.kind === 'door-switch')
            options.push({
              action: def.kind === 'door' ? 'door' : 'switch',
              priority: 60,
              disabled: this.door.active ? null : 'missing',
            });
          if (def.device)
            options.push({
              action: 'use',
              priority: 50,
              disabled: this.objects.held(actor)?.definition.twoHanded
                ? 'hands'
                : this.devices.get(def.id)!.battery < def.device.useCost
                  ? 'battery'
                  : null,
            });
          if (def.kind === 'end') options.push({ action: 'finish', priority: 40, disabled: null });
          if (
            actor === 'player' &&
            (!this.controller.grounded ||
              this.controller.activity.capturing ||
              this.controller.activity.incapacitated)
          )
            return options.map((option) => ({ ...option, disabled: 'busy' as const }));
          return options;
        },
        execute: (actor, action) => {
          if (action === 'pickup' || action === 'join') {
            if (!this.objects.pickup(actor, def.id)) return false;
            if (def.id === 'pickup') this.collected = true;
            emit('pickup');
            return true;
          }
          if (action === 'inspect') {
            this.inspected = def.id;
            emit('inspect');
            return true;
          }
          if (action === 'door' || action === 'switch') {
            this.doorOpen = !this.doorOpen;
            emit('door');
            return true;
          }
          if (action === 'use' && def.device) {
            const device = this.devices.get(def.id)!;
            device.battery -= def.device.useCost;
            device.uses++;
            device.readings = [...this.objects.objects.values()]
              .filter(
                (object) =>
                  Math.hypot(
                    object.pose.position.x - entity.position.x,
                    object.pose.position.z - entity.position.z,
                  ) <= this.config.objects.maxStretch,
              )
              .map((object) => ({ id: object.id, durability: object.durability }));
            emit('use');
            return true;
          }
          if (action === 'finish') {
            if (this.finishAction) return this.finishAction(actor);
            const sample = this.objects.objects.get('pickup');
            if (
              sample &&
              sample.invalidSeconds === 0 &&
              sample.state !== 'recovery' &&
              (sample.owners.has(actor) ||
                Math.hypot(
                  sample.pose.position.x - entity.position.x,
                  sample.pose.position.y - entity.position.y,
                  sample.pose.position.z - entity.position.z,
                ) < config.reach)
            ) {
              this.completed = true;
              emit('finish');
            } else emit('blocked');
            return true;
          }
          return false;
        },
      });
    }
  }
  step(seconds: number, input: EngineInput): void {
    if (this.completed) {
      input.interact = false;
      return;
    }
    this.time += seconds;
    for (const entity of this.registry.entities.values()) {
      Object.assign(entity.previousRotation, entity.rotation);
      entity.previous.x = entity.position.x;
      entity.previous.y = entity.position.y;
      entity.previous.z = entity.position.z;
    }
    this.carrier.yaw = input.yaw;
    this.carrier.pitch = input.pitch;
    this.carrier.eyeOffset = this.eyeOffset;
    const held = this.objects.held('player');
    this.controller.setActivity({
      carrying: Boolean(held),
      twoHanded: held?.definition.twoHanded ?? false,
      loadKg: this.objects.load('player'),
      carryDrainPerKg: this.config.objects.carryDrainPerKg,
    });
    this.physics.movePlayer(this.controller.prepare(seconds, input, this.physics));
    this.objects.step(seconds);
    for (const entity of this.registry.entities.values()) {
      if (entity.definition.cargo && !this.objects.objects.has(entity.definition.id)) {
        entity.active = false;
        if (this.inspected === entity.definition.id) this.inspected = null;
      }
    }
    // A sliding door reopens before it can close onto a player in the aperture.
    if (
      !this.doorOpen &&
      this.door.position.y > this.door.definition.position[1] + 0.001 &&
      Math.abs(this.player.position.x - this.door.position.x) < 1.15 &&
      Math.abs(this.player.position.z - this.door.position.z) < 0.8
    )
      this.doorOpen = true;
    if (!this.doorOpen)
      for (const object of this.objects.objects.values()) {
        const p = object.pose.position,
          size = this.registry.require(object.id).definition.size;
        if (
          Math.abs(p.x - this.door.position.x) < 0.8 + Math.hypot(size[0], size[2]) / 2 &&
          Math.abs(p.z - this.door.position.z) < 0.2 + Math.hypot(size[0], size[2]) / 2 &&
          p.y < 3
        )
          this.doorOpen = true;
      }
    const targetY = this.door.definition.position[1] + (this.doorOpen ? this.config.doorLift : 0);
    this.door.position.y +=
      Math.sign(targetY - this.door.position.y) *
      Math.min(Math.abs(targetY - this.door.position.y), this.config.doorSpeed * seconds);
    this.physics.moveDoor(this.door.definition.id, this.door.position);
    this.physics.step(seconds);
    this.physics.readPosition('player', this.player.position);
    for (const object of this.objects.objects.values()) {
      const entity = this.registry.require(object.id);
      if (!entity.active) {
        this.objects.remove(object.id);
        this.physics.remove(object.id);
        continue;
      }
      this.physics.readObject(object.id, object.pose);
      Object.assign(entity.position, object.pose.position);
      Object.assign(entity.rotation, object.pose.rotation);
    }
    this.controller.resolve(
      this.physics,
      Math.hypot(
        this.player.position.x - this.player.previous.x,
        this.player.position.z - this.player.previous.z,
      ),
    );
    if (this.controller.footstep) this.emit('footstep');
    const origin = {
      x: this.player.position.x,
      y: this.player.position.y + this.eyeOffset,
      z: this.player.position.z,
    };
    const currentHeld = this.objects.held('player');
    this.interaction.detect('player', origin, input.yaw, input.pitch, currentHeld?.id);
    if (input.drop) this.objects.drop('player');
    if (input.rotate) this.objects.rotate('player', 1);
    if (input.rotateBack) this.objects.rotate('player', -1);
    if (input.place && !this.objects.place('player', this.config.reach)) this.emit('blocked');
    else if (input.place) this.emit('place');
    if (input.inspect) {
      const id = currentHeld?.id ?? this.interaction.target;
      if (
        id &&
        this.registry.entities.get(id)?.definition.cargo &&
        (this.registry.entities.get(id)?.definition.artifactRules?.inspect ?? true)
      ) {
        this.inspected = id;
        this.emit('inspect');
      }
    }
    if ((input.interact || input.use) && this.controller.beginInteraction()) {
      const prompt = this.interaction.prompt;
      if (prompt && (!input.use || prompt.action === 'use')) {
        if (!this.interaction.commit('player', prompt)) this.emit('blocked');
      }
    }
    input.interact = false;
    input.drop = false;
    input.place = false;
    input.rotate = false;
    input.rotateBack = false;
    input.inspect = false;
    input.use = false;
  }
  destroyEntity(id: string): boolean {
    const entity = this.registry.entities.get(id);
    if (!entity?.active || id === 'player') return false;
    entity.active = false;
    this.objects.remove(id);
    this.devices.delete(id);
    this.physics.remove(id);
    if (this.inspected === id) this.inspected = null;
    if (this.interaction.target === id) this.interaction.prompt = null;
    return true;
  }
  closeInspection(): void {
    this.inspected = null;
  }
  dispose(): void {
    this.objects.dispose();
    this.interactables.clear();
    this.interaction.prompt = null;
    this.registry.dispose();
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
