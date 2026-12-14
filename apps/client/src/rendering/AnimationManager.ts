import { AnimationMixer, type AnimationClip, type Object3D } from 'three';
import type { PlayerState } from '@da-hanh/game-core';

/** Owns mixer bindings. Animation is presentation only and never drives colliders. */
export class AnimationManager {
  private readonly mixers = new Map<Object3D, AnimationMixer>();
  private readonly sets = new Map<
    Object3D,
    {
      clips: Record<PlayerState, AnimationClip>;
      state: PlayerState | null;
    }
  >();
  addPlayer(root: Object3D, clips: Record<PlayerState, AnimationClip>): void {
    this.mixers.set(root, new AnimationMixer(root));
    this.sets.set(root, { clips, state: null });
  }
  transition(root: Object3D, state: PlayerState, blend = 0.16): void {
    const set = this.sets.get(root);
    const mixer = this.mixers.get(root);
    if (!set || !mixer || set.state === state) return;
    const previous = set.state ? mixer.clipAction(set.clips[set.state]) : null;
    const gaitChange =
      set.state &&
      ['Walking', 'Running'].includes(set.state) &&
      ['Walking', 'Running'].includes(state);
    const phase = previous && gaitChange ? previous.time / previous.getClip().duration : 0;
    if (blend === 0) mixer.stopAllAction();
    else if (set.state) mixer.clipAction(set.clips[set.state]).fadeOut(blend);
    const action = mixer.clipAction(set.clips[state]).reset().setEffectiveWeight(1);
    if (gaitChange) action.time = phase * action.getClip().duration;
    if (blend > 0) action.fadeIn(blend);
    action.play();
    set.state = state;
  }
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
    this.sets.clear();
  }
}
