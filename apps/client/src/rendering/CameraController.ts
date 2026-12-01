import type { Camera } from 'three';
import type { Entity, EngineInput } from '@da-hanh/game-core';

export class CameraController {
  update(
    camera: Camera,
    player: Entity,
    input: EngineInput,
    alpha: number,
    eyeOffset: number,
  ): void {
    camera.position.set(
      player.previous.x + (player.position.x - player.previous.x) * alpha,
      player.previous.y + (player.position.y - player.previous.y) * alpha + eyeOffset,
      player.previous.z + (player.position.z - player.previous.z) * alpha,
    );
    camera.rotation.set(input.pitch, input.yaw, 0, 'YXZ');
  }
}
