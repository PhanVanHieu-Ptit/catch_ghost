import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { type Entity, type EngineInput, type PlayerController } from '@da-hanh/game-core';
import { AnimationManager } from './AnimationManager';
import { playerClips } from './PlayerAnimations';

export function PlayerAvatar({
  player,
  motor,
  input,
  visible,
  frame,
  reducedMotion,
}: {
  player: Entity;
  motor: PlayerController;
  input: EngineInput;
  visible: boolean;
  frame: { readonly current: { alpha: number; paused: boolean } };
  reducedMotion: boolean;
}) {
  const root = useRef<Group>(null);
  const posture = useRef<Group>(null);
  const manager = useMemo(() => new AnimationManager(), []);
  const locomotion = useMemo(() => new AnimationManager(), []);
  useEffect(() => {
    if (root.current) {
      manager.addPlayer(root.current, playerClips('upper'));
      locomotion.addPlayer(root.current, playerClips('lower'));
    }
    return () => {
      manager.dispose();
      locomotion.dispose();
    };
  }, [manager, locomotion]);
  useFrame((_, delta) => {
    if (!root.current) return;
    root.current.visible = visible;
    const { alpha, paused } = frame.current;
    root.current.position.set(
      player.previous.x + (player.position.x - player.previous.x) * alpha,
      player.previous.y + (player.position.y - player.previous.y) * alpha,
      player.previous.z + (player.position.z - player.previous.z) * alpha,
    );
    root.current.rotation.y = input.yaw;
    if (posture.current)
      posture.current.position.y = motor.crouched && motor.state !== 'Crouching' ? -0.6 : 0;
    if (!paused) {
      manager.transition(root.current, motor.state, reducedMotion ? 0 : 0.16);
      const travel = motor.activity.incapacitated
        ? 'Incapacitated'
        : !motor.grounded
          ? motor.verticalSpeed > 0
            ? 'Jumping'
            : 'Falling'
          : motor.moving
            ? motor.running
              ? 'Running'
              : 'Walking'
            : 'Idle';
      locomotion.transition(root.current, travel, reducedMotion ? 0 : 0.16);
      manager.update(reducedMotion ? 0 : Math.min(delta, 0.1));
      locomotion.update(reducedMotion ? 0 : Math.min(delta, 0.1));
    }
  }, -1);
  return (
    <group ref={root} visible={visible}>
      <group ref={posture}>
        <group name="rig">
          <mesh position={[0, 0.1, 0]} castShadow>
            <boxGeometry args={[0.44, 0.6, 0.25]} />
            <meshStandardMaterial color="#42605e" />
          </mesh>
          <mesh position={[0, 0.58, 0]} castShadow>
            <boxGeometry args={[0.28, 0.3, 0.28]} />
            <meshStandardMaterial color="#c5aa6e" />
          </mesh>
          {([-1, 1] as const).map((side) => (
            <group key={side}>
              <group name={side === -1 ? 'leftLeg' : 'rightLeg'} position={[side * 0.13, -0.2, 0]}>
                <mesh position={[0, -0.28, 0]} castShadow>
                  <boxGeometry args={[0.18, 0.55, 0.2]} />
                  <meshStandardMaterial color="#233d43" />
                </mesh>
              </group>
              <group name={side === -1 ? 'leftArm' : 'rightArm'} position={[side * 0.31, 0.35, 0]}>
                <mesh position={[0, -0.23, 0]} castShadow>
                  <boxGeometry args={[0.14, 0.48, 0.15]} />
                  <meshStandardMaterial color="#42605e" />
                </mesh>
              </group>
            </group>
          ))}
        </group>
      </group>
    </group>
  );
}
