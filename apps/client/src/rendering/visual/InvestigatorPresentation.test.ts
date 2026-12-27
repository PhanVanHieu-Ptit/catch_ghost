import { expect, it } from 'vitest';
import { AnimationClip, Group, NumberKeyframeTrack } from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { InvestigatorPresentation } from './InvestigatorPresentation.js';

function fixture() {
  const scene = new Group();
  const rig = new Group();
  rig.name = 'rig';
  scene.add(rig);
  const mouth = new Group();
  mouth.name = 'mouth';
  mouth.scale.y = 0.005;
  scene.add(mouth);
  for (const name of ['browLeft', 'browRight']) {
    const brow = new Group();
    brow.name = name;
    scene.add(brow);
  }
  const animations = [
    new AnimationClip('Idle', 1, [new NumberKeyframeTrack('rig.position[y]', [0, 1], [0, 1])]),
    new AnimationClip('Carrying', 1, [new NumberKeyframeTrack('rig.position[y]', [0, 1], [2, 2])]),
  ];
  return { model: { scene, animations } as GLTF, rig, mouth };
}
it('freezes animation and facial changes while paused, then restores a new carry pose', () => {
  const { model, rig, mouth } = fixture(),
    presenter = new InvestigatorPresentation();
  presenter.attach(model);
  for (let i = 0; i < 4; i++) presenter.update('Idle', 'neutral', 0.1, false);
  const y = rig.position.y,
    face = mouth.scale.y;
  presenter.update('Carrying', 'scared', 0.1, false, true);
  expect(rig.position.y).toBe(y);
  expect(mouth.scale.y).toBe(face);
  for (let i = 0; i < 5; i++) presenter.update('Carrying', 'scared', 0.1, false);
  expect(rig.position.y).toBeCloseTo(2);
  expect(mouth.scale.y).toBeGreaterThan(0.02);
  presenter.dispose();
  presenter.dispose();
});
it('samples a static pose in reduced motion and releases previous model bindings on replacement', () => {
  const first = fixture(),
    second = fixture(),
    presenter = new InvestigatorPresentation();
  presenter.attach(first.model);
  presenter.update('Idle', 'neutral', 0.1, false);
  presenter.attach(second.model);
  const released = first.rig.position.y;
  expect(released).toBe(0);
  for (let i = 0; i < 10; i++) presenter.update('Carrying', 'scared', 0.1, true);
  expect(second.rig.position.y).toBe(2);
  expect(second.mouth.scale.y).toBe(0.024);
  expect(first.rig.position.y).toBe(released);
  presenter.update('Idle', 'neutral', 0.1, true);
  expect(second.rig.position.y).toBe(0);
  expect(second.mouth.scale.y).toBe(0.005);
  presenter.dispose();
  presenter.update('Idle', 'neutral', 1, false);
  expect(second.rig.position.y).toBe(0);
});
