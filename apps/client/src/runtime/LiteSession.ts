import { createStore } from 'zustand/vanilla';
import { liteConfig, prototypeDefinition, ghostCatalog } from '@da-hanh/content';
import {
  EntityRegistry,
  GameLoop,
  LiteRun,
  PlayerController,
  createLiteLayout,
  type EntityDefinition,
  type LiteSnapshot,
  type PrototypeDefinition,
} from '@da-hanh/game-core';
import type { LiteConfig, LiteKit, LiteWorld } from '@da-hanh/shared';
import { InputManager } from '../input/InputManager.js';
import { PhysicsWorld, preloadPhysics } from '../physics/PhysicsWorld.js';
import { AudioManager } from '../rendering/AudioManager.js';

export function liteWorldDefinition(
  config: LiteConfig,
  layout: ReturnType<typeof createLiteLayout>,
): PrototypeDefinition {
  const entities: EntityDefinition[] = [config.map.floor, ...config.map.boxes].map((box) => ({
    ...box,
    kind: box.kind === 'door' ? 'door' : 'solid',
  }));
  for (const item of layout.loot)
    entities.push({
      id: item.id,
      kind: 'solid',
      position: [item.position.x, item.position.y, item.position.z],
      size: [0.5, 0.7, 0.5],
      color: item.color,
    });
  for (const hide of config.map.hiding)
    entities.push({
      id: hide.id,
      kind: 'solid',
      position: hide.position,
      size: [0.25, 1.4, 0.25],
      color: '#85c9b6',
    });
  for (const door of config.map.boxes.filter((b) => b.kind === 'door'))
    entities.push({
      id: door.id.replace('door.', 'switch.'),
      kind: 'solid',
      position: [door.position[0] - 1.3, 0.95, 0.25],
      size: [0.28, 0.4, 0.24],
      color: '#dab06a',
    });
  entities.push(
    {
      id: 'exit',
      kind: 'solid',
      position: config.map.exit,
      size: [1.2, 1.4, 0.4],
      color: '#85c9b6',
    },
    {
      id: 'player',
      kind: 'player',
      position: config.map.player,
      size: [0.6, 1.8, 0.6],
      color: '#85c9b6',
    },
  );
  return {
    ...prototypeDefinition,
    controller: { ...prototypeDefinition.controller, ...config.movement },
    reach: config.reach,
    entities,
  };
}

export interface LiteView extends LiteSnapshot {
  readonly stamina: number;
  readonly position: string;
  readonly yaw: number;
  readonly pitch: number;
}

/** One session owns one real Rapier world, input, clock, core run and audio graph. */
export class LiteSession {
  readonly input = new InputManager();
  readonly audio = new AudioManager();
  readonly physics: PhysicsWorld;
  readonly definition: PrototypeDefinition;
  readonly registry: EntityRegistry;
  readonly motor: PlayerController;
  readonly run: LiteRun;
  readonly store;
  readonly loop: GameLoop;
  readonly previousGhost = { x: 0, z: 0 };
  private publishTime = 0;
  private lastEvent = 0;
  private lastEnemyState = 'Dormant';
  private lastBeat: number | null = null;
  disposed = false;
  private constructor(
    seed: string,
    kit: LiteKit,
    readonly config: LiteConfig,
  ) {
    const layout = createLiteLayout(config, seed);
    this.definition = liteWorldDefinition(config, layout);
    this.registry = new EntityRegistry(this.definition.entities);
    this.motor = new PlayerController(this.definition.controller, this.definition.gravity);
    let physics: PhysicsWorld | undefined;
    try {
      this.physics = physics = new PhysicsWorld(this.definition);
      const world: LiteWorld = {
        lineOfSight: (a, b, ignore) => this.physics.lineOfSight(a, b, ignore),
        segmentClear: (a, b) =>
          this.physics.segmentClear(a, b, config.enemy.radius, config.enemy.height),
        removeLoot: (id) => {
          this.physics.remove(id);
          this.registry.require(id).active = false;
        },
        placeLoot: (item, p) => {
          const entity = this.registry.require(item.id);
          if (!this.physics.addStaticFixture({ ...entity.definition, position: [p.x, p.y, p.z] }))
            return false;
          Object.assign(entity.position, p);
          Object.assign(entity.previous, p);
          entity.active = true;
          return true;
        },
        door: (id, open) => {
          const entity = this.registry.require(id),
            [x, y, z] = entity.definition.position;
          if (!open) {
            const player = this.registry.require('player').position;
            const occupants = [player, ...this.run.ghosts.ghosts.values()].map((p) =>
              'position' in p ? p.position : p,
            );
            if (
              occupants.some(
                (p) =>
                  Math.abs(p.x - x) < entity.definition.size[0] / 2 + 0.4 &&
                  Math.abs(p.z - z) < 0.65,
              )
            )
              return false;
          }
          entity.position.y = y + (open ? 3.6 : 0);
          this.physics.moveDoor(id, { x, y: entity.position.y, z });
          return true;
        },
      };
      this.run = new LiteRun(config, seed, kit, crypto.randomUUID(), world, ghostCatalog);
      for (const [id, open] of this.run.doors) world.door(id, open);
      const entrance = this.registry.require(this.run.layout.initiallyOpen).position;
      this.input.state.yaw = Math.atan2(
        this.run.position.x - entrance.x,
        this.run.position.z - entrance.z,
      );
      this.physics.step(1 / config.fixedStepHz);
      this.physics.readPosition('player', this.registry.require('player').position);
      this.loop = new GameLoop({ fixedStepHz: config.fixedStepHz, maxCatchupSteps: 5 }, (dt) =>
        this.step(dt),
      );
      this.store = createStore<LiteView>(() => this.snapshot());
      this.audio.setOcclusionQuery((a, b) => !this.physics.lineOfSight(a, b));
    } catch (error) {
      physics?.dispose();
      this.registry.dispose();
      this.input.dispose();
      this.audio.dispose();
      throw error;
    }
  }
  static async load(
    seed: string,
    kit: LiteKit,
    signal: AbortSignal,
    config = liteConfig,
  ): Promise<LiteSession> {
    await preloadPhysics();
    if (signal.aborted) throw new Error('Lite loading canceled');
    return new LiteSession(seed, kit, config);
  }
  readonly attach = (canvas: HTMLCanvasElement): void => {
    this.input.attach(canvas);
    this.input.focus();
    if (this.run.phase === 'Preparing') {
      this.run.start();
      const g = this.run.ghosts.ghosts.get('lite-spirit')!;
      Object.assign(this.previousGhost, g.position);
      this.publish();
    }
  };
  readonly tick = (delta: number): number => this.loop.advance(delta);
  get eyeOffset(): number {
    return (
      this.definition.eyeOffset -
      (this.motor.crouched
        ? 2 * (this.definition.playerHalfHeight - this.definition.controller.crouchHalfHeight)
        : 0)
    );
  }
  private step(dt: number): void {
    if (!this.run.active) return;
    const player = this.registry.require('player'),
      ghost = this.run.ghosts.ghosts.get('lite-spirit');
    Object.assign(player.previous, player.position);
    if (ghost) Object.assign(this.previousGhost, ghost.position);
    for (const [id] of this.run.doors)
      Object.assign(this.registry.require(id).previous, this.registry.require(id).position);
    const input = this.input.sample();
    this.motor.setActivity({
      carrying: this.run.bag.length > 0,
      loadKg: this.run.weight,
      capturing: this.run.phase === 'Extracting',
      incapacitated: false,
    });
    const movement = this.run.hidden
      ? { ...input, moveX: 0, moveZ: 0, sprint: false, crouch: true, jump: false }
      : input;
    this.physics.movePlayer(this.motor.prepare(dt, movement, this.physics));
    this.physics.step(dt);
    this.physics.readPosition('player', player.position);
    this.motor.resolve(
      this.physics,
      Math.hypot(player.position.x - player.previous.x, player.position.z - player.previous.z),
    );
    const eye = { ...player.position, y: player.position.y + this.eyeOffset };
    const direction = {
      x: -Math.sin(input.yaw) * Math.cos(input.pitch),
      y: Math.sin(input.pitch),
      z: -Math.cos(input.yaw) * Math.cos(input.pitch),
    };
    const target = this.physics.trace(eye, direction, this.config.reach);
    this.run.step(dt, {
      position: player.position,
      eyeY: eye.y,
      yaw: input.yaw,
      crouched: this.motor.crouched,
      running: this.motor.running,
      footstep: this.motor.footstep,
      target,
    });
    if (input.use) this.run.toggleLight();
    if (input.drop) {
      const item = this.run.bag.at(-1);
      if (item) this.run.drop(item.id);
    }
    if (input.interact) this.run.interact();
    input.interact = false;
    input.use = false;
    input.drop = false;
    input.jump = false;
    input.place = false;
    input.inspect = false;
    input.rotate = false;
    input.rotateBack = false;
    this.audio.setListener(eye, input.yaw);
    if (this.motor.footstep) this.audio.footstep('concrete');
    if (ghost && ghost.state !== this.lastEnemyState) {
      if (ghost.state === 'Alert')
        this.audio.play('alert', { position: { ...ghost.position, y: 1.4 } });
      if (ghost.state === 'Chase')
        this.audio.play('chase', { position: { ...ghost.position, y: 1.4 } });
      if (ghost.state === 'Interact')
        this.audio.play('windup', { position: { ...ghost.position, y: 1.4 } });
      this.lastEnemyState = ghost.state;
    }
    if (this.lastEvent !== this.run.eventId) {
      this.lastEvent = this.run.eventId;
      if (this.run.notice === 'collected' || this.run.notice === 'rattle')
        this.audio.play('artifact');
      if (this.run.notice === 'door') this.audio.play('door');
      if (this.run.notice === 'hit') this.audio.play('blocked');
      if (this.run.notice === 'lightOn' || this.run.notice === 'lightOff')
        this.audio.play('equipment');
    }
    const beat =
      this.run.phase === 'Extracting'
        ? Math.ceil((1 - this.run.snapshot().extraction) * this.config.extractionSeconds)
        : null;
    if (beat !== null && beat !== this.lastBeat)
      this.audio.play(this.lastBeat === null ? 'extraction' : 'countdown');
    this.lastBeat = beat;
    this.audio.setMusic(
      this.run.phase === 'Extracting'
        ? 'extraction'
        : ghost && ['Chase', 'Interact'].includes(ghost.state)
          ? 'danger'
          : ghost && ['Alert', 'Investigate'].includes(ghost.state)
            ? 'tension'
            : 'calm',
    );
    this.publishTime += dt;
    if (this.publishTime >= 0.1 || this.run.phase === 'Results') {
      this.publishTime = 0;
      this.publish();
    }
  }
  private snapshot(): LiteView {
    const p = this.registry.require('player').position;
    return {
      ...this.run.snapshot(),
      stamina: this.motor.stamina,
      yaw: this.input.state.yaw,
      pitch: this.input.state.pitch,
      position: `${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}`,
    };
  }
  private publish(): void {
    this.store.setState(this.snapshot());
  }
  confirmEarly(value: boolean): void {
    if (this.loop.paused) return;
    this.run.confirmEarly(value);
    this.publish();
    this.input.focus();
  }
  drop(id: string): void {
    if (this.loop.paused) return;
    this.run.drop(id);
    this.publish();
    this.input.focus();
  }
  abandon(): void {
    this.run.abandon();
    this.publish();
  }
  setPaused(paused: boolean): void {
    this.loop.setPaused(paused);
    this.input.setEnabled(!paused);
    this.audio.setScenePaused(paused);
  }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.input.dispose();
    this.audio.dispose();
    this.run.dispose();
    this.physics.dispose();
    this.registry.dispose();
  }
}
