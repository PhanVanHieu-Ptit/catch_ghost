import { artifactCatalog, prototypeDefinition, anomalyTuning } from '@da-hanh/content';
import {
  ArtifactRegistry,
  ArtifactFactory,
  ArtifactBehaviorSystem,
  ArtifactCodex,
  ArtifactExtractionSystem,
  AnomalyDirector,
  type ArtifactEffect,
  type PrototypeDefinition,
  type PrototypeSimulation,
} from '@da-hanh/game-core';
import type { ArtifactInstance } from '@da-hanh/shared';
import type { PhysicsWorld } from '../physics/PhysicsWorld.js';
import type { AudioManager } from '../rendering/AudioManager.js';

const SAVE_KEY = 'da-hanh.artifact-codex.v1';
export const artifactRegistry = new ArtifactRegistry(artifactCatalog);
export function readArtifactCodex(): ArtifactCodex {
  const codex = new ArtifactCodex(artifactRegistry);
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) codex.restore(JSON.parse(raw));
  } catch {
    /* Invalid/inaccessible local data never blocks play. No rewards are imported. */
  }
  return codex;
}
export function artifactPrototype(definitionId: string): PrototypeDefinition {
  const d = artifactRegistry.require(definitionId);
  return {
    ...prototypeDefinition,
    entities: prototypeDefinition.entities
      .filter((e) => !e.cargo || e.id === 'pickup')
      .map((e) =>
        e.id === 'pickup'
          ? {
              ...e,
              position: [e.position[0], 0.22 + d.size[1] / 2, e.position[2]] as const,
              size: d.size,
              color: d.model.color,
              emissive: d.model.emissive,
              artifactRules: {
                inspect: d.interactionRules.inspect,
                pickup: d.interactionRules.pickup,
              },
              cargo: {
                weight: d.weight,
                durability: d.durability,
                carriers: d.interactionRules.carriers,
                twoHanded: d.interactionRules.twoHanded,
                label: 'sampleName',
                information: 'sampleInfo',
              },
            }
          : e,
      ),
  };
}
const distance = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
/** Composition adapter for an artifact-only lab. Mission/AI/economy remain separate. */
export class ArtifactSession {
  readonly factory: ArtifactFactory;
  readonly codex = readArtifactCodex();
  readonly behaviors: ArtifactBehaviorSystem;
  readonly extraction: ArtifactExtractionSystem;
  readonly instance: ArtifactInstance;
  readonly effects = new Map<string, ArtifactEffect>();
  caption: string | null = null;
  readonly anomalyDirector: AnomalyDirector;
  private readonly anomalyContext = { difficulty: 'standard', players: 1, progress: 0 } as const;
  get anomaly(): number {
    return this.anomalyDirector.level;
  }
  saveFailed = false;
  actionRejected = false;
  private saveVersion = -1;
  private pendingAction: {
    type: 'pickup' | 'withdraw' | 'launch' | 'cancel' | 'deposit';
    early: boolean;
  } | null = null;
  constructor(
    private readonly sim: PrototypeSimulation,
    private readonly physics: PhysicsWorld,
    audio: Pick<AudioManager, 'artifact'>,
    definitionId: string,
  ) {
    this.anomalyDirector = new AnomalyDirector(`artifact-lab/${definitionId}`, anomalyTuning, {
      targets: () => [],
      safe: () => false,
      apply: () => false,
      release: () => true,
      endCycle: () => {
        sim.completed = true;
        this.pendingAction = null;
        this.extraction.fail();
        this.behaviors.dispose();
      },
    });
    this.factory = new ArtifactFactory(artifactRegistry, crypto.randomUUID());
    this.instance = this.factory.create(
      definitionId,
      'pickup',
      sim.registry.require('pickup').position,
    );
    this.behaviors = new ArtifactBehaviorSystem(
      this.factory,
      {
        move: (_instance, target) =>
          distance(target, sim.registry.require('end').position) >
            artifactCatalog.tuning.extraction.radius && physics.moveArtifact('pickup', target),
        weight: (_instance, weight) => {
          const cargo = sim.objects.objects.get('pickup');
          if (cargo) cargo.weight = weight;
          physics.setArtifactWeight('pickup', weight);
        },
        effect: (effect, active) => {
          if (active) {
            this.anomalyDirector.signal('environment', effect.id, this.anomalyContext);
            this.effects.set(effect.id, effect);
            this.caption = artifactRegistry.require(effect.definitionId).audio.caption;
            if (
              effect.behavior.type === 'randomAudio' ||
              (effect.behavior.type === 'environment' && effect.behavior.event === 'pipeKnock')
            ) {
              const source = artifactRegistry.require(effect.definitionId).audio;
              const radius = effect.behavior.radius;
              audio.artifact({
                ...source,
                gain:
                  source.gain *
                  Math.max(0, 1 - distance(sim.player.position, this.instance.position) / radius),
              });
            }
          } else {
            this.effects.delete(effect.id);
            if (!this.effects.size) this.caption = null;
          }
        },
      },
      `${artifactCatalog.contentVersion}/${definitionId}`,
    );
    this.extraction = new ArtifactExtractionSystem(
      this.factory,
      {
        actor: (id) =>
          id !== 'player'
            ? null
            : {
                active: !sim.controller.activity.incapacitated,
                boarded: this.boarded,
                position: sim.player.position,
                freeHands: !sim.objects.held('player'),
                availableLoad: sim.carrier.hardLoad - sim.carrier.baseLoad,
              },
        canDeposit: (_actor, instance) => {
          const cargo = sim.objects.objects.get('pickup');
          return Boolean(
            cargo &&
            cargo.invalidSeconds === 0 &&
            cargo.state === 'carried' &&
            instance.owners.includes('player') &&
            distance(instance.position, sim.registry.require('end').position) <=
              artifactCatalog.tuning.extraction.radius &&
            this.canSeeCargo(),
          );
        },
        canWithdraw: () => !sim.objects.held('player') && this.boarded,
        custody: (instance) => {
          const entity = sim.registry.require('pickup');
          if (
            instance.custody === 'escrow' ||
            instance.custody === 'extracted' ||
            instance.custody === 'lost'
          ) {
            sim.objects.remove('pickup');
            physics.remove('pickup');
            entity.active = false;
            if (sim.inspected === 'pickup') sim.closeInspection();
          } else if (instance.custody === 'world') {
            // Reuse the original ID/body lifecycle at the validated deposit socket.
            const position = {
              ...sim.registry.require('end').position,
              y: this.definition.size[1] / 2 + 0.02,
              z: sim.registry.require('end').position.z + 0.8,
            };
            if (!physics.restoreArtifact(entity.definition, position)) {
              instance.custody = 'escrow';
              return;
            }
            sim.objects.register('pickup', entity.definition.cargo!, position);
            const cargo = sim.objects.objects.get('pickup')!;
            cargo.durability = instance.durability;
            cargo.weight = instance.weight;
            Object.assign(entity.position, position);
            Object.assign(entity.previous, position);
            Object.assign(instance.position, position);
            entity.active = true;
          }
        },
      },
      this.codex,
    );
    sim.finishAction = () => {
      this.queue(sim.objects.held('player') ? 'deposit' : 'launch');
      return true;
    };
  }
  get definition() {
    return artifactRegistry.require(this.instance.definitionId);
  }
  get canPickup(): boolean {
    return (
      this.definition.interactionRules.pickup &&
      this.sim.controller.grounded &&
      !this.sim.controller.activity.incapacitated &&
      !this.sim.controller.activity.capturing &&
      this.sim.objects.pickupReason('player', 'pickup') === null
    );
  }
  get boarded(): boolean {
    return (
      distance(this.sim.player.position, this.sim.registry.require('end').position) <=
      artifactCatalog.tuning.extraction.radius
    );
  }
  private canSeeCargo(): boolean {
    const origin = {
      x: this.sim.player.position.x,
      y: this.sim.player.position.y + this.sim.eyeOffset,
      z: this.sim.player.position.z,
    };
    const p = this.instance.position,
      length = distance(origin, p);
    return (
      length > 0 &&
      this.physics.trace(
        origin,
        {
          x: (p.x - origin.x) / length,
          y: (p.y - origin.y) / length,
          z: (p.z - origin.z) / length,
        },
        this.sim.config.reach,
      ) === 'pickup'
    );
  }
  queue(type: 'pickup' | 'withdraw' | 'launch' | 'cancel' | 'deposit', early = false): void {
    this.pendingAction = { type, early };
  }
  step(seconds: number): void {
    if (this.anomalyDirector.cycleEnded) return;
    const cargo = this.sim.objects.objects.get('pickup');
    if (cargo && (this.instance.custody === 'world' || this.instance.custody === 'carried')) {
      Object.assign(this.instance.position, cargo.pose.position);
      this.instance.durability = cargo.durability;
      this.instance.owners = [...cargo.owners];
      this.instance.custody = cargo.owners.size ? 'carried' : 'world';
      if (this.instance.custody === 'carried')
        this.anomalyDirector.signal('artifactCollected', this.instance.id, this.anomalyContext);
      if (cargo.owners.has('player') || this.sim.inspected === 'pickup')
        this.codex.discover(this.instance);
    }
    this.behaviors.step(seconds);
    this.anomalyDirector.step(seconds, this.anomalyContext, this.behaviors.anomalyPerSecond());
    if (this.anomalyDirector.cycleEnded) {
      this.extraction.step(seconds, true);
      this.behaviors.dispose();
      this.pendingAction = null;
      return;
    }
    // Scanner cannot expose false evidence during an interference lease.
    if (this.behaviors.interferenceAt(this.sim.registry.require('calibrator').position) > 0)
      this.sim.devices.get('calibrator')!.readings = [];
    const action = this.pendingAction;
    this.pendingAction = null;
    if (action) {
      const accepted =
        action.type === 'pickup'
          ? this.canPickup &&
            this.sim.controller.beginInteraction() &&
            Boolean(this.sim.interactables.get('pickup')?.execute('player', 'pickup'))
          : action.type === 'deposit'
            ? this.extraction.beginDeposit('player', this.instance.id)
            : action.type === 'withdraw'
              ? this.extraction.withdraw('player', this.instance.id)
              : action.type === 'launch'
                ? this.extraction.beginLaunch('player', action.early)
                : this.extraction.cancelLaunch('player');
      this.actionRejected = !accepted;
    }
    this.extraction.step(seconds, this.sim.controller.activity.incapacitated);
    if (this.extraction.state !== 'open') {
      this.sim.completed = true;
      this.behaviors.dispose();
    }
    if (this.codex.revision !== this.saveVersion) {
      this.saveVersion = this.codex.revision;
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(this.codex.save()));
        this.saveFailed = false;
      } catch {
        this.saveFailed = true;
      }
    }
  }
  dispose(): void {
    this.behaviors.dispose();
    this.anomalyDirector.dispose();
    this.factory.dispose();
    this.effects.clear();
    this.sim.finishAction = undefined;
  }
}
