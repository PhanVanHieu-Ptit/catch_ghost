import type { Screen } from '../ui/store.js';

export const sceneHashes = {
  lite: '#lite',
  lite3d: '#lite3d',
  tutorial: '#tutorial',
  visuals: '#visuals',
  story: '#story',
  economy: '#economy',
  base: '#base',
  missions: '#missions',
  capture: '#capture',
  anomaly: '#anomaly',
  ghosts: '#ghosts',
  artifacts: '#artifacts',
  // The map lab treats the `map` query key as an explicit seed; a bare #map is empty.
  map: '#map-viewer',
  prototype: '#prototype',
  station: '#station',
} as const;
export type AppScene = keyof typeof sceneHashes;
export interface AppRoute {
  readonly scene: AppScene;
  readonly screen: Screen | null;
}

/** Existing map query links and mission suffixes remain accepted. Unknown anchors stay in the shell. */
export function parseAppRoute(hash: string): AppRoute {
  if (!hash) return { scene: 'lite', screen: null };
  for (const scene of Object.keys(sceneHashes) as AppScene[])
    if (hash === sceneHashes[scene]) return { scene, screen: scene === 'station' ? 'main' : null };
  if (hash.startsWith('#missions')) return { scene: 'missions', screen: null };
  if (new URLSearchParams(hash.slice(1)).has('map')) return { scene: 'map', screen: null };
  const screen =
    hash === '#lobby'
      ? 'lobby'
      : hash === '#inventory'
        ? 'inventory'
        : hash === '#characters'
          ? 'characters'
          : null;
  return { scene: 'station', screen };
}
export function screenHash(screen: Screen): string {
  return ['lobby', 'inventory', 'characters'].includes(screen) ? `#${screen}` : '#station';
}
