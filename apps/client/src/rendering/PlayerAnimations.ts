import { AnimationClip, NumberKeyframeTrack } from 'three';
import { playerStates, type PlayerState } from '@da-hanh/game-core';

/** Original blockout rig. All clips share tracks so cross-fades restore the full pose. */
export function playerClips(
  layer: 'all' | 'upper' | 'lower' = 'all',
): Record<PlayerState, AnimationClip> {
  return Object.fromEntries(
    playerStates.map((state) => {
      const moving = state === 'Walking' || state === 'Running';
      const air = state === 'Jumping' || state === 'Falling';
      const crouch = state === 'Crouching' || state === 'Hiding';
      const hold = state === 'Carrying' || state === 'Capturing';
      const down = state === 'Incapacitated' || state === 'Captured';
      const amplitude = state === 'Running' ? 0.8 : 0.4;
      const duration = state === 'Running' ? 0.48 : 0.8;
      const times = [0, duration / 2, duration];
      const track = (path: string, values: number[]) =>
        new NumberKeyframeTrack(path, times, values);
      const pose = (path: string, value: number) => track(path, [value, value, value]);
      return [
        state,
        new AnimationClip(
          state,
          duration,
          [
            track(
              'leftLeg.rotation[x]',
              moving
                ? [amplitude, -amplitude, amplitude]
                : [air ? 0.5 : 0, air ? 0.5 : 0, air ? 0.5 : 0],
            ),
            track(
              'rightLeg.rotation[x]',
              moving
                ? [-amplitude, amplitude, -amplitude]
                : [air ? -0.3 : 0, air ? -0.3 : 0, air ? -0.3 : 0],
            ),
            track(
              'leftArm.rotation[x]',
              hold
                ? [-1.1, -1.1, -1.1]
                : moving
                  ? [-amplitude * 0.6, amplitude * 0.6, -amplitude * 0.6]
                  : [air ? -0.4 : 0, air ? -0.4 : 0, air ? -0.4 : 0],
            ),
            track(
              'rightArm.rotation[x]',
              hold
                ? [-1.1, -1.1, -1.1]
                : state === 'Interacting'
                  ? [-0.5, -1.5, -0.5]
                  : moving
                    ? [amplitude * 0.6, -amplitude * 0.6, amplitude * 0.6]
                    : [air ? -0.4 : 0, air ? -0.4 : 0, air ? -0.4 : 0],
            ),
            pose('leftArm.rotation[z]', hold ? -0.12 : 0.06),
            pose('rightArm.rotation[z]', hold ? 0.12 : -0.06),
            pose('rig.position[y]', crouch ? -0.6 : down ? -0.55 : 0),
            pose('rig.rotation[x]', down ? 1.3 : crouch ? 0.2 : 0),
          ].filter((track) => {
            const leg = track.name.startsWith('leftLeg.') || track.name.startsWith('rightLeg.');
            return layer === 'all' || (layer === 'lower' ? leg : !leg);
          }),
        ),
      ];
    }),
  ) as Record<PlayerState, AnimationClip>;
}
