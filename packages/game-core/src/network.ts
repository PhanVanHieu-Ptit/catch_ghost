import type {
  MovementInput,
  NetworkPose,
  NetworkSettings,
  ReplicatedPlayer,
  ReplicatedDoor,
  StatePatch,
} from '@da-hanh/shared';

/** Rooms are authored chambers; board travel changes chamber and increments pose epoch. */
export function chamberOrigin(nodeId: string, nodes: readonly { id: string }[]) {
  return {
    x:
      Math.max(
        0,
        nodes.findIndex((n) => n.id === nodeId),
      ) * 12,
    y: 0,
    z: 0,
  };
}
export function neutralInput(sequence = 0): MovementInput {
  return { sequence, moveX: 0, moveZ: 0, yaw: 0, pitch: 0, sprint: false, crouch: false };
}
/** Same fixed-tick sweep on authority and predictor. No client position or duration accepted. */
export function predictMovement(
  player: ReplicatedPlayer,
  input: MovementInput,
  settings: NetworkSettings,
  origin: NetworkPose['position'],
  door: ReplicatedDoor | undefined,
): ReplicatedPlayer {
  const blocked = ['Incapacitated', 'Capturing'].includes(player.animation);
  const length = Math.max(1, Math.hypot(input.moveX, input.moveZ));
  const speed =
    settings.movementSpeed *
    (input.crouch
      ? settings.crouchMultiplier
      : input.sprint && player.animation !== 'Carrying'
        ? settings.sprintMultiplier
        : 1);
  const dt = 1 / settings.fixedStepHz;
  const x = blocked
    ? 0
    : (input.moveX * Math.cos(input.yaw) + input.moveZ * Math.sin(input.yaw)) / length;
  const z = blocked
    ? 0
    : (-input.moveX * Math.sin(input.yaw) + input.moveZ * Math.cos(input.yaw)) / length;
  const next = {
    x: Math.max(origin.x - 3.6, Math.min(origin.x + 3.6, player.position.x + x * speed * dt)),
    y: 0,
    z: Math.max(-3.6, Math.min(3.6, player.position.z + z * speed * dt)),
  };
  // A chamber partition spans its width. Sweep, rather than endpoint overlap, prevents tunnelling.
  if (
    door &&
    !door.open &&
    Math.min(player.position.z, next.z) < 0.35 &&
    Math.max(player.position.z, next.z) > -0.35
  ) {
    next.z = player.position.z >= 0 ? Math.max(0.35, next.z) : Math.min(-0.35, next.z);
  }
  const moving = Math.hypot(next.x - player.position.x, next.z - player.position.z) > 1e-6;
  return {
    ...player,
    position: next,
    yaw: input.yaw,
    pitch: input.pitch,
    input,
    animation:
      blocked || player.animation === 'Carrying'
        ? player.animation
        : input.crouch
          ? 'Crouching'
          : moving
            ? input.sprint
              ? 'Running'
              : 'Walking'
            : 'Idle',
  };
}
export function poseDistance(a: NetworkPose, b: NetworkPose): number {
  return Math.hypot(
    a.position.x - b.position.x,
    a.position.y - b.position.y,
    a.position.z - b.position.z,
  );
}
export function interpolatePose(a: NetworkPose, b: NetworkPose, alpha: number): NetworkPose {
  const t = Math.max(0, Math.min(1, alpha));
  const angle = Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw));
  return {
    position: {
      x: a.position.x + (b.position.x - a.position.x) * t,
      y: a.position.y + (b.position.y - a.position.y) * t,
      z: a.position.z + (b.position.z - a.position.z) * t,
    },
    yaw: a.yaw + angle * t,
    pitch: a.pitch + (b.pitch - a.pitch) * t,
  };
}
const object = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === 'object' && !Array.isArray(v);
const safe = (key: string) => !['__proto__', 'prototype', 'constructor'].includes(key);
/** Arrays are atomic; entity dictionaries and nested mission fields are diffed independently. */
export function diffState(
  previous: unknown,
  next: unknown,
  path: readonly string[] = [],
): StatePatch[] {
  if (JSON.stringify(previous) === JSON.stringify(next)) return [];
  if (!object(previous) || !object(next)) return [{ path, value: next }];
  const patches: StatePatch[] = [];
  for (const key of Object.keys(previous))
    if (safe(key) && !Object.hasOwn(next, key))
      patches.push({ path: [...path, key], remove: true });
  for (const key of Object.keys(next))
    if (safe(key)) patches.push(...diffState(previous[key], next[key], [...path, key]));
  return patches;
}
export function applyStatePatches<T>(state: T, patches: readonly StatePatch[]): T {
  let result: unknown = JSON.parse(JSON.stringify(state));
  for (const patch of patches) {
    if (patch.path.some((key) => !safe(key)) || patch.path.length > 32)
      throw new Error('Invalid state patch');
    if (!patch.path.length) {
      result = patch.value;
      continue;
    }
    let target = result;
    for (const key of patch.path.slice(0, -1)) {
      if (!object(target) || !Object.hasOwn(target, key)) throw new Error('Invalid state path');
      target = target[key];
    }
    if (!object(target)) throw new Error('Invalid state target');
    const key = patch.path[patch.path.length - 1]!;
    if (patch.remove) delete target[key];
    else target[key] = patch.value;
  }
  return result as T;
}
