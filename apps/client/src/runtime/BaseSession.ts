import { AudioManager } from '../rendering/AudioManager.js';
import { createStore } from 'zustand/vanilla';
import {
  EntityRegistry,
  GameLoop,
  PlayerController,
  type EntityDefinition,
  type PrototypeDefinition,
} from '@da-hanh/game-core';
import { baseCatalog, prototypeDefinition, defaultSimulationConfig } from '@da-hanh/content';
import type { BaseAreaId, BaseState } from '@da-hanh/shared';
import { InputManager } from '../input/InputManager.js';
import { PhysicsWorld, preloadPhysics } from '../physics/PhysicsWorld.js';

export function baseWorldDefinition(): PrototypeDefinition {
  const entities: EntityDefinition[] = [];
  const box = (
    id: string,
    position: [number, number, number],
    size: [number, number, number],
    color = '#253f43',
  ) => entities.push({ id, kind: 'solid', position, size, color });
  box('floor', [0, -0.2, -12], [16, 0.4, 30], '#1b3036');
  box('west', [-8, 1.6, -12], [0.2, 3.2, 30]);
  box('east', [8, 1.6, -12], [0.2, 3.2, 30]);
  box('south', [0, 1.6, 3], [16, 3.2, 0.2]);
  box('north', [0, 1.6, -27], [16, 3.2, 0.2]);
  for (const z of [-2, -8, -14, -20])
    for (const x of [-5, 5]) box(`partition.${x}.${z}`, [x, 1.5, z], [6, 3, 0.12]);
  for (const a of baseCatalog.areas) {
    const [x, , z] = a.position;
    box(`station.${a.id}`, [x, 0.9, z - 1.4], [1.6, 1.8, 0.6], a.color);
    if (a.id === 'rest' || a.id === 'simulation')
      box(`gate.${a.id}`, [Math.sign(x) * 2, 1.5, z], [0.16, 3, 5.8], '#8b6465');
    if (a.id === 'archives') box('gate.archives', [0, 1.5, -20.5], [3.9, 3, 0.16], '#8b6465');
  }
  entities.push({
    id: 'player',
    kind: 'player',
    position: [0, 1, 1],
    size: [0.6, 1.8, 0.6],
    color: '#95c7bf',
  });
  return { ...prototypeDefinition, entities };
}
export class BaseSession {
  readonly audio = new AudioManager();
  readonly input = new InputManager();
  readonly config = baseWorldDefinition();
  readonly registry = new EntityRegistry(this.config.entities);
  readonly motor = new PlayerController(this.config.controller, this.config.gravity);
  readonly store = createStore<{
    target: BaseAreaId | null;
    opened: BaseAreaId | null;
    x: number;
    z: number;
    training: number;
    trained: boolean;
  }>(() => ({ target: null, opened: null, x: 0, z: 1, training: 0, trained: false }));
  readonly loop: GameLoop;
  private elapsed = 0;
  private trainingIndex = -1;
  private trainingElapsed = 0;
  private position = { x: 0, y: 0, z: 0 };
  private direction = { x: 0, y: 0, z: -1 };
  readonly trainingPoints = [
    [4, -16],
    [6, -16],
    [6, -18],
    [4, -18],
  ] as const;
  private constructor(
    readonly physics: PhysicsWorld,
    private readonly onTraining: () => void,
  ) {
    this.loop = new GameLoop(defaultSimulationConfig, (dt) => this.step(dt));
  }
  static async load(onTraining: () => void): Promise<BaseSession> {
    await preloadPhysics();
    return new BaseSession(new PhysicsWorld(baseWorldDefinition()), onTraining);
  }
  sync(state: BaseState): void {
    for (const u of baseCatalog.upgrades)
      if (u.effect === 'area' && state.upgrades.includes(u.id)) {
        const gate = this.registry.entities.get(`gate.${u.area}`);
        if (gate?.active) {
          gate.active = false;
          this.physics.remove(gate.definition.id);
        }
      }
  }
  private step(dt: number): void {
    const player = this.registry.require('player'),
      oldX = player.position.x,
      oldZ = player.position.z;
    Object.assign(player.previous, player.position);
    const input = this.input.sample();
    this.physics.movePlayer(this.motor.prepare(dt, input, this.physics));
    this.physics.step(dt);
    this.physics.readPosition('player', player.position);
    this.motor.resolve(
      this.physics,
      Math.hypot(player.position.x - oldX, player.position.z - oldZ),
    );
    this.position.x = player.position.x;
    this.position.y = player.position.y + this.config.eyeOffset;
    this.position.z = player.position.z;
    this.audio.setListener(this.position, input.yaw);
    if (this.motor.footstep) this.audio.footstep('concrete');
    this.direction.x = -Math.sin(input.yaw) * Math.cos(input.pitch);
    this.direction.y = Math.sin(input.pitch);
    this.direction.z = -Math.cos(input.yaw) * Math.cos(input.pitch);
    const hit = this.physics.trace(this.position, this.direction, 3, 'player');
    const target = baseCatalog.areas.find((a) => `station.${a.id}` === hit)?.id ?? null;
    if (input.interact && target) {
      this.store.setState({ opened: target });
      this.pause(true);
    }
    if (this.trainingIndex >= 0) {
      this.trainingElapsed += dt;
      const point = this.trainingPoints[this.trainingIndex]!;
      if (Math.hypot(player.position.x - point[0], player.position.z - point[1]) < 0.65) {
        this.trainingIndex++;
        if (this.trainingIndex === this.trainingPoints.length) {
          this.trainingIndex = -1;
          this.onTraining();
          this.store.setState({ trained: true });
        }
      }
      if (this.trainingElapsed > 60) this.trainingIndex = -1;
    }
    this.elapsed += dt;
    if (this.elapsed >= 0.1) {
      this.elapsed = 0;
      this.store.setState({
        target,
        x: player.position.x,
        z: player.position.z,
        training: this.trainingIndex + 1,
      });
    }
  }
  startTraining(): void {
    this.trainingIndex = 0;
    this.trainingElapsed = 0;
    this.store.setState({ trained: false, opened: null });
    this.pause(false);
    this.input.focus();
  }
  setSensitivity(value: number): void {
    this.input.setSensitivity(value);
  }
  pause(value: boolean): void {
    this.loop.setPaused(value);
    this.audio.setScenePaused(value);
    this.input.setEnabled(!value);
  }
  open(): void {
    const target = this.store.getState().target;
    if (target) {
      this.store.setState({ opened: target });
      this.pause(true);
    }
  }
  close(): void {
    this.store.setState({ opened: null });
    this.pause(false);
    this.input.focus();
  }
  dispose(): void {
    this.audio.dispose();
    this.input.dispose();
    this.registry.dispose();
    this.physics.dispose();
  }
}
