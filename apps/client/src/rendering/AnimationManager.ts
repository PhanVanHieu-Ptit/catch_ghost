import { AnimationMixer, type AnimationClip, type Object3D } from 'three';

/** Owns mixer bindings. Animation is presentation only and never drives colliders. */
export class AnimationManager {
  private readonly mixers = new Map<Object3D, AnimationMixer>();
  add(root: Object3D, clip: AnimationClip): void {
    let mixer = this.mixers.get(root);
    if (!mixer) {
      mixer = new AnimationMixer(root);
      this.mixers.set(root, mixer);
    }
    mixer.clipAction(clip).play();
  }
  update(delta: number): void {
    for (const mixer of this.mixers.values()) mixer.update(delta);
  }
  dispose(): void {
    for (const [root, mixer] of this.mixers) {
      mixer.stopAllAction();
      mixer.uncacheRoot(root);
    }
    this.mixers.clear();
  }
}
