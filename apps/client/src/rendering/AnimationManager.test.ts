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

it('blends player actions and restores the complete idle pose after carrying', async () => {
  const { playerClips } = await import('./PlayerAnimations.js');
  const root = new Object3D();
  for (const name of ['leftLeg', 'rightLeg', 'leftArm', 'rightArm', 'rig']) {
    const node = new Object3D();
    node.name = name;
    root.add(node);
  }
  const manager = new AnimationManager();
  manager.addPlayer(root, playerClips());
  manager.transition(root, 'Idle');
  manager.update(0.2);
  manager.transition(root, 'Carrying');
  manager.update(0.08);
  const arm = root.getObjectByName('rightArm')!;
  expect(arm.rotation.x).toBeLessThan(0);
  expect(arm.rotation.x).toBeGreaterThan(-1.1);
  manager.update(0.2);
  expect(arm.rotation.x).toBeCloseTo(-1.1);
  manager.transition(root, 'Idle');
  manager.update(0.2);
  expect(arm.rotation.x).toBeCloseTo(0);
  manager.transition(root, 'Incapacitated', 0);
  manager.update(0);
  expect(root.getObjectByName('rig')!.rotation.x).toBeCloseTo(1.3);
  manager.dispose();
});

it('blends walking legs independently while carrying with both arms', async () => {
  const { playerClips } = await import('./PlayerAnimations.js');
  const root = new Object3D();
  for (const name of ['leftLeg', 'rightLeg', 'leftArm', 'rightArm', 'rig']) {
    const node = new Object3D();
    node.name = name;
    root.add(node);
  }
  const upper = new AnimationManager();
  const lower = new AnimationManager();
  upper.addPlayer(root, playerClips('upper'));
  lower.addPlayer(root, playerClips('lower'));
  upper.transition(root, 'Carrying', 0);
  lower.transition(root, 'Walking', 0);
  upper.update(0.1);
  lower.update(0.1);
  const leg = root.getObjectByName('leftLeg')!;
  const start = leg.rotation.x;
  upper.update(0.2);
  lower.update(0.2);
  expect(leg.rotation.x).not.toBeCloseTo(start);
  expect(root.getObjectByName('rightArm')!.rotation.x).toBeCloseTo(-1.1);
  lower.transition(root, 'Idle');
  upper.update(0.2);
  lower.update(0.2);
  expect(leg.rotation.x).toBeCloseTo(0);
  expect(root.getObjectByName('rightArm')!.rotation.x).toBeCloseTo(-1.1);
  upper.dispose();
  lower.dispose();
});

it('preserves the footfall phase when blending walk to run', async () => {
  const { playerClips } = await import('./PlayerAnimations.js');
  const root = new Object3D();
  for (const name of ['leftLeg', 'rightLeg']) {
    const node = new Object3D();
    node.name = name;
    root.add(node);
  }
  const lower = new AnimationManager();
  lower.addPlayer(root, playerClips('lower'));
  lower.transition(root, 'Walking', 0);
  lower.update(0.1);
  const walk = root.getObjectByName('leftLeg')!.rotation.x;
  lower.transition(root, 'Running', 0);
  lower.update(0);
  expect(root.getObjectByName('leftLeg')!.rotation.x).toBeCloseTo(walk * 2);
  lower.dispose();
});

it('cross-fades hide and captured poses back to idle without leaving posture offsets', async () => {
  const { playerClips } = await import('./PlayerAnimations.js');
  const root = new Object3D();
  for (const name of ['leftLeg', 'rightLeg', 'leftArm', 'rightArm', 'rig']) {
    const node = new Object3D();
    node.name = name;
    root.add(node);
  }
  const manager = new AnimationManager();
  manager.addPlayer(root, playerClips());
  const rig = root.getObjectByName('rig')!;
  manager.transition(root, 'Hiding', 0);
  manager.update(0.2);
  expect(rig.position.y).toBeCloseTo(-0.6);
  manager.transition(root, 'Captured');
  manager.update(0.2);
  expect(rig.rotation.x).toBeCloseTo(1.3);
  manager.transition(root, 'Idle');
  manager.update(0.2);
  expect(rig.position.y).toBeCloseTo(0);
  expect(rig.rotation.x).toBeCloseTo(0);
  manager.dispose();
});
