import type { GhostStimulus, MapPosition } from '@da-hanh/shared';
import type { ArtifactEffect } from '../artifacts/behaviors.js';
/** Bridge leased artifact effects into perception without exposing carrier identity or hidden flags.
 * Authority keeps this immutable event until TTL expiry, and removes it when the effect is cancelled. */
export function artifactGhostStimulus(
  effect: ArtifactEffect,
  position: MapPosition,
  roomId: string,
): GhostStimulus | null {
  const behavior = effect.behavior;
  const kind =
    behavior.type === 'attractSpirit'
      ? 'artifact'
      : behavior.type === 'randomAudio' ||
          (behavior.type === 'environment' && behavior.event === 'pipeKnock')
        ? 'noise'
        : behavior.type === 'light'
          ? 'light'
          : null;
  if (!kind || !('radius' in behavior)) return null;
  return {
    id: `artifact/${effect.id}`,
    kind,
    position: { ...position },
    roomId,
    at: effect.expiresAt - behavior.duration,
    radius: behavior.radius,
    strength: 'strength' in behavior ? behavior.strength : 1,
  };
}
