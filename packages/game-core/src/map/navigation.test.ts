import { describe, expect, it } from 'vitest';
import { findNavigationPath } from './navigation.js';
import { createMapSeed, MapRandom } from './seed.js';

describe('navigation and random contracts', () => {
  it('uses path costs and reports unreachable or missing destinations', () => {
    const graph = {
      nodes: ['a', 'b', 'c', 'd'].map((id) => ({ id, roomId: id, position: { x: 0, z: 0 } })),
      edges: [
        { from: 'a', to: 'b', cost: 10 },
        { from: 'a', to: 'c', cost: 1 },
        { from: 'c', to: 'b', cost: 1 },
      ],
    };
    expect(findNavigationPath(graph, 'a', 'b')).toEqual(['a', 'c', 'b']);
    expect(findNavigationPath(graph, 'b', 'a')).toEqual(['b', 'c', 'a']);
    expect(findNavigationPath(graph, 'a', 'd')).toBeNull();
    expect(findNavigationPath(graph, 'a', 'missing')).toBeNull();
  });
  it('produces independent deterministic streams and bounded random values', () => {
    const seed = createMapSeed('stream', { id: 'kit', version: '1' }),
      a = new MapRandom(seed, 'layout'),
      b = new MapRandom(seed, 'layout'),
      ambient = new MapRandom(seed, 'ambient');
    let differs = false;
    for (let i = 0; i < 1000; i++) {
      const value = a.next();
      expect(value).toBe(b.next());
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
      differs ||= value !== ambient.next();
    }
    expect(differs).toBe(true);
  });
});
