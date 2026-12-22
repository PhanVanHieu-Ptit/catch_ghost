import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { type Entity, type EngineInput, type PlayerController } from '@da-hanh/game-core';
import { locomotionDelta } from '../config/visual';
import { AnimationManager } from './AnimationManager';
import { CharacterRig } from './visual/CharacterRig';
import { useVisuals } from './visual/VisualContext';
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
  const visuals = useVisuals();
  const minimalMotion = reducedMotion || visuals.reducedMotion;
  const travelled = useRef(motor.distance);
  const travelTick = useRef({ latest: motor.distance, previous: motor.distance });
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
      posture.current.position.y =
        motor.crouched && !['Crouching', 'Hiding'].includes(motor.state) ? -0.6 : 0;
    if (travelTick.current.latest !== motor.distance) {
      travelTick.current.previous = travelTick.current.latest;
      travelTick.current.latest = motor.distance;
    }
    const distanceNow =
      travelTick.current.previous +
      (travelTick.current.latest - travelTick.current.previous) * alpha;
    const distance = Math.max(0, distanceNow - travelled.current);
    travelled.current = distanceNow;
    if (!paused) {
      manager.transition(root.current, motor.state, minimalMotion ? 0 : 0.16);
      const travel = motor.activity.captured
        ? 'Captured'
        : motor.activity.hiding
          ? 'Hiding'
          : motor.activity.incapacitated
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
      locomotion.transition(root.current, travel, minimalMotion ? 0 : 0.16);
      manager.update(minimalMotion ? 0 : Math.min(delta, 0.1));
      locomotion.update(
        minimalMotion
          ? 0
          : motor.grounded && motor.moving
            ? locomotionDelta(distance, motor.config.stride, motor.running)
            : Math.min(delta, 0.1),
      );
    }
  }, -1);
  return (
    <group ref={root} visible={visible}>
      <group ref={posture}>
        <CharacterRig expression={() => motor.state} />
      </group>
    </group>
  );
}
