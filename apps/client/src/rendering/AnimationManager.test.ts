import { expect, it } from 'vitest';
import { AnimationClip, NumberKeyframeTrack, Object3D } from 'three';
import { AnimationManager } from './AnimationManager.js';

it('advances bound animation and releases it on disposal', () => {
  const manager = new AnimationManager();
  const object = new Object3D();
  manager.add(
    object,
    new AnimationClip('turn', 1, [new NumberKeyframeTrack('.rotation[y]', [0, 1], [0, 2])]),
  );
  manager.update(0.25);
  expect(object.rotation.y).toBeCloseTo(0.5);
  manager.dispose();
  manager.dispose();
  const rotation = object.rotation.y;
  manager.update(0.25);
  expect(object.rotation.y).toBe(rotation);
});
