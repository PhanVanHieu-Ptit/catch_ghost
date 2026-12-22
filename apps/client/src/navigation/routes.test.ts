import { describe, it, expect } from 'vitest';
import { parseAppRoute, sceneHashes, screenHash } from './routes.js';

describe('scene route contract', () => {
  it('restores every scene deep link and preserves legacy mission/map query URLs', () => {
    for (const [scene, hash] of Object.entries(sceneHashes))
      expect(parseAppRoute(hash).scene).toBe(scene);
    expect(parseAppRoute('#missions?invite=station13').scene).toBe('missions');
    expect(parseAppRoute('#map=station-zero&seed=13').scene).toBe('map');
  });
  it('opens the playable expedition by default and keeps the station and shell deep links', () => {
    expect(parseAppRoute('#economy').scene).toBe('economy');
    expect(parseAppRoute('')).toEqual({ scene: 'lite', screen: null });
    expect(parseAppRoute('#station')).toEqual({ scene: 'station', screen: 'main' });
    expect(screenHash('main')).toBe('#station');
    for (const screen of ['lobby', 'inventory', 'characters'] as const)
      expect(parseAppRoute(screenHash(screen))).toEqual({ scene: 'station', screen });
    expect(parseAppRoute('#main-content')).toEqual({ scene: 'station', screen: null });
  });
});
