import { expect, it } from 'vitest';
import { PerspectiveCamera } from 'three';
import { prototypeDefinition } from '@da-hanh/content';
import { EntityRegistry, PlayerController } from '@da-hanh/game-core';
import { CameraController, type CameraClip } from './CameraController.js';

it('smooths posture and steps, can disable bobbing, and clips after every camera move', () => {
  const rig = new CameraController();
  const camera = new PerspectiveCamera();
  const entity = new EntityRegistry(prototypeDefinition.entities).require('player');
  const motor = new PlayerController(prototypeDefinition.controller, 9.81);
  motor.grounded = true;
  motor.moving = true;
  const input = { moveX: 0, moveZ: 0, yaw: 0, pitch: 0, interact: false };
  let calls = 0;
  const clip: CameraClip = (_, desired, output) => {
    calls++;
    output.copy(desired);
  };
  const update = (eye: number, third = false, bob = false) =>
    rig.update(camera, entity, input, 1, eye, motor, 1 / 60, third, bob, clip);
  update(0.65);
  expect(camera.position.y).toBeCloseTo(1.55);
  update(0.05);
  expect(camera.position.y).toBeGreaterThan(0.95);
  expect(camera.position.y).toBeLessThan(1.55);
  for (let i = 0; i < 60; i++) update(0.65);
  motor.distance = prototypeDefinition.controller.stride / 4;
  for (let i = 0; i < 60; i++) update(0.65, false, true);
  expect(camera.position.y).toBeCloseTo(1.575, 3);
  for (let i = 0; i < 60; i++) update(0.65);
  expect(camera.position.y).toBeCloseTo(1.55, 3);
  for (let i = 0; i < 60; i++) update(0.65, true);
  expect(camera.position.z).toBeCloseTo(6, 3);
  input.yaw = Math.PI / 2;
  update(0.65, true);
  expect(camera.position.x).toBeCloseTo(2.5, 3);
  expect(camera.rotation.y).toBeCloseTo(Math.PI / 2);
  expect(calls).toBeGreaterThan(120);
});
