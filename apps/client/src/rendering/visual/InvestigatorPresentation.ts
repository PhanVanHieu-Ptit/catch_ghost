import { AnimationMixer, type AnimationAction, type Object3D } from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { PlayerState } from '@da-hanh/game-core';
import { approach } from '../../config/visual.js';

export const investigatorExpressions = [
  'neutral',
  'curious',
  'focused',
  'scared',
  'relieved',
  'amused',
] as const;
export type InvestigatorExpression = (typeof investigatorExpressions)[number];
export const investigatorViews = ['front', 'side', 'back', 'face'] as const;
export type InvestigatorView = (typeof investigatorViews)[number];
export const investigatorPoses = [
  'Idle',
  'Walking',
  'Running',
  'Carrying',
  'Crouching',
  'Capturing',
] as const;

/** One model, mixer and bindings. No physics, input, timers, persistent data or React state. */
export class InvestigatorPresentation {
  private model: GLTF | null = null;
  private mixer: AnimationMixer | null = null;
  private action: AnimationAction | null = null;
  private pose: PlayerState | null = null;
  private mouth: Object3D | undefined;
  private brows: (Object3D | undefined)[] = [];

  attach(model: GLTF): void {
    this.dispose();
    this.model = model;
    this.mixer = new AnimationMixer(model.scene);
    this.mouth = model.scene.getObjectByName('mouth');
    this.brows = ['browLeft', 'browRight'].map((name) => model.scene.getObjectByName(name));
  }
  update(
    state: PlayerState,
    expression: InvestigatorExpression,
    delta: number,
    reducedMotion: boolean,
    paused = false,
  ): void {
    if (!this.model || !this.mixer || paused) return;
    const dt = Math.max(0, Math.min(delta, 0.1));
    if (state !== this.pose) {
      const clip = this.model.animations.find((candidate) => candidate.name === state);
      if (clip) {
        if (reducedMotion) this.mixer.stopAllAction();
        else this.action?.fadeOut(0.16);
        this.action = this.mixer.clipAction(clip).reset().setEffectiveWeight(1).play();
        if (!reducedMotion) this.action.fadeIn(0.16);
        this.pose = state;
      }
    }
    // Static accessibility mode samples a pose, never leaves an old walk half blended.
    if (reducedMotion && this.action) {
      this.mixer.stopAllAction();
      this.action.reset().setEffectiveWeight(1).play();
      this.mixer.update(0);
    } else this.mixer.update(dt);
    const brows = {
      neutral: 0.1,
      curious: 0.26,
      focused: -0.22,
      scared: 0.42,
      relieved: 0.06,
      amused: -0.08,
    }[expression];
    const height = {
      neutral: 0.005,
      curious: 0.009,
      focused: 0.004,
      scared: 0.024,
      relieved: 0.007,
      amused: 0.013,
    }[expression];
    if (this.mouth) {
      this.mouth.scale.y = reducedMotion ? height : approach(this.mouth.scale.y, height, dt);
      this.mouth.rotation.z = expression === 'amused' ? -0.12 : 0;
    }
    this.brows.forEach((brow, index) => {
      if (!brow) return;
      const target = (index === 0 ? 1 : -1) * brows;
      brow.rotation.z = reducedMotion ? target : approach(brow.rotation.z, target, dt);
    });
  }
  dispose(): void {
    this.mixer?.stopAllAction();
    if (this.model) this.mixer?.uncacheRoot(this.model.scene);
    this.model = null;
    this.mixer = null;
    this.action = null;
    this.pose = null;
    this.mouth = undefined;
    this.brows = [];
  }
}
