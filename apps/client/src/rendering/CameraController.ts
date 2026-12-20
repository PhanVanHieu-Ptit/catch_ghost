import { Vector3, type Camera } from 'three';
import type { Entity, EngineInput } from '@da-hanh/game-core';
import type { CameraMotion } from '../contracts/LiteSession.js';
import type { Vector3 as Position } from '@da-hanh/shared';
export type CameraClip = (origin: Position, desired: Position, output: Vector3) => void;

/** Smooth vertical steps/posture and camera arm; recheck collision after smoothing. */
export class CameraController {
  private initialized = false;
  private height = 0;
  private arm = 0;
  private readonly anchor = new Vector3();
  private readonly desired = new Vector3();
  private readonly safe = new Vector3();
  update(
    camera: Camera,
    player: Readonly<Pick<Entity, 'position' | 'previous'>>,
    input: Readonly<EngineInput>,
    alpha: number,
    eyeOffset: number,
    motor: Readonly<CameraMotion>,
    delta: number,
    thirdPerson: boolean,
    bobbing: boolean,
    clip: CameraClip,
  ): void {
    const response = 1 - Math.exp(-motor.config.cameraResponse * Math.min(delta, 0.1));
    const bodyY = player.previous.y + (player.position.y - player.previous.y) * alpha;
    const bob =
      bobbing && motor.grounded && motor.moving && !thirdPerson
        ? Math.sin((motor.distance * Math.PI * 2) / motor.config.stride) * motor.config.bobAmplitude
        : 0;
    const targetHeight = bodyY + eyeOffset + bob;
    const targetArm = thirdPerson ? motor.config.thirdPersonDistance : 0;
    if (!this.initialized) {
      this.height = targetHeight;
      this.arm = targetArm;
      this.initialized = true;
    } else {
      this.height += (targetHeight - this.height) * response;
      this.arm += (targetArm - this.arm) * response;
    }
    this.anchor.set(
      player.previous.x + (player.position.x - player.previous.x) * alpha,
      this.height,
      player.previous.z + (player.position.z - player.previous.z) * alpha,
    );
    clip(player.position, this.anchor, this.safe);
    this.desired.copy(this.safe);
    this.desired.x += Math.sin(input.yaw) * Math.cos(input.pitch) * this.arm;
    this.desired.y -= Math.sin(input.pitch) * this.arm;
    this.desired.z += Math.cos(input.yaw) * Math.cos(input.pitch) * this.arm;
    clip(this.safe, this.desired, camera.position);
    camera.rotation.set(input.pitch, input.yaw, 0, 'YXZ');
  }
}
