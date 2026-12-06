import type {
  GhostCaptureContext,
  GhostCaptureReason,
  GhostDefinition,
  GhostInstance,
  GhostTuning,
  GhostWorld,
} from '@da-hanh/shared';
import { ghostDistance } from './navigation.js';
/** Pure eligibility check. Context is supplied by trusted simulation/equipment adapters. */
export function captureEligibility(
  ghost: GhostInstance,
  definition: GhostDefinition,
  context: GhostCaptureContext | null,
  tuning: GhostTuning,
  world: Pick<GhostWorld, 'lineOfSight'>,
): GhostCaptureReason | null {
  if (ghost.state === 'Captured') return 'captured';
  if (ghost.state === 'Dormant') return 'dormant';
  if (!context?.active) return 'actor';
  if (!context.freeHands) return 'hands';
  if (!Number.isFinite(context.battery) || context.battery <= 0) return 'battery';
  if (!context.capsuleAvailable) return 'capsule';
  const evidence = definition.evidence.filter((e) => context.evidence.includes(e.code));
  if (new Set(evidence.map((e) => e.type)).size < 2) return 'evidence';
  if (context.identifiedAs !== definition.id) return 'identity';
  if (context.recipe !== definition.capture.recipe) return 'recipe';
  if (
    !Number.isFinite(context.frequency) ||
    context.frequency < 0 ||
    context.frequency > 1 ||
    Math.abs(context.frequency - definition.capture.frequency) > tuning.frequencyTolerance + 1e-9
  )
    return 'frequency';
  if (
    !context.anchor ||
    !Number.isFinite(context.anchor.x) ||
    !Number.isFinite(context.anchor.z) ||
    ghostDistance(context.anchor, ghost.position) > tuning.captureRange
  )
    return 'anchor';
  if (
    !Number.isFinite(context.position.x) ||
    !Number.isFinite(context.position.z) ||
    ghostDistance(context.position, ghost.position) > tuning.captureRange
  )
    return 'range';
  if (!world.lineOfSight(context.position, ghost.position)) return 'los';
  const c = definition.capture;
  const valid =
    c.condition === 'quiet'
      ? Number.isFinite(context.quietSeconds) && context.quietSeconds >= c.threshold
      : c.condition === 'reflectionScanned'
        ? context.reflectionScanned
        : c.condition === 'disguiseRevealed'
          ? context.disguiseRevealed
          : c.condition === 'lureExtinguished'
            ? context.lureExtinguished
            : c.condition === 'illuminated'
              ? Number.isFinite(context.light) && context.light >= c.threshold
              : Number.isFinite(context.stableSeconds) && context.stableSeconds >= c.threshold;
  return valid ? null : c.condition;
}
