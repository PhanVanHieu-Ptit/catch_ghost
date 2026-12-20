import { describe, it, expect } from 'vitest';
import { parseAppRoute, sceneHashes, screenHash } from './routes.js';

describe('scene route contract', () => {
  it('restores every scene deep link and preserves legacy mission/map query URLs', () => {
    for (const [scene, hash] of Object.entries(sceneHashes))
      expect(parseAppRoute(hash).scene).toBe(scene);
    expect(parseAppRoute('#missions?invite=station13').scene).toBe('missions');
    expect(parseAppRoute('#map=station-zero&seed=13').scene).toBe('map');
  });
  it('leaves economy on an empty hash and restores shell deep links while allowing skip anchors', () => {
    expect(parseAppRoute('#economy').scene).toBe('economy');
    expect(parseAppRoute('')).toEqual({ scene: 'station', screen: 'main' });
    for (const screen of ['lobby', 'inventory', 'characters'] as const)
      expect(parseAppRoute(screenHash(screen))).toEqual({ scene: 'station', screen });
    expect(parseAppRoute('#main-content')).toEqual({ scene: 'station', screen: null });
  });
});
