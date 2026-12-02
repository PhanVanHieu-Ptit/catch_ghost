import { describe, expect, it } from 'vitest';
import {
  InteractionDetector,
  InteractionRegistry,
  type Interactable,
  type InteractionOption,
} from './interaction.js';

describe('interaction selection and lifecycle', () => {
  it('orders actions by availability and priority, and revalidates permission at commit', () => {
    const registry = new InteractionRegistry();
    let busy = false,
      commits = 0;
    const options = (): InteractionOption[] => [
      { action: 'inspect', priority: 10, disabled: null },
      { action: 'pickup', priority: 50, disabled: busy ? 'busy' : null },
    ];
    registry.register({
      id: 'sample',
      isActive: () => true,
      options,
      execute: () => {
        commits++;
        busy = true;
        return true;
      },
    });
    const detector = new InteractionDetector(registry, { trace: () => 'sample' }, 2.2);
    const prompt = detector.detect('actor', { x: 0, y: 1, z: 0 }, 0, 0)!;
    expect(prompt.action).toBe('pickup');
    expect(detector.commit('actor', prompt)).toBe(true);
    expect(detector.commit('actor', prompt)).toBe(false);
    expect(commits).toBe(1);
    expect(detector.detect('actor', { x: 0, y: 1, z: 0 }, 0, 0)?.action).toBe('inspect');
    expect(detector.detect('actor', { x: 0, y: 1, z: 0 }, NaN, 0)).toBeNull();
  });
  it('does not target through an unregistered occluder and safely unregisters a destroyed target', () => {
    const registry = new InteractionRegistry();
    let hit: string | null = 'wall';
    let active = true;
    const entry: Interactable = {
      id: 'sample',
      isActive: () => active,
      options: () => [{ action: 'pickup', priority: 50, disabled: null }],
      execute: () => true,
    };
    const unregister = registry.register(entry);
    expect(() => registry.register(entry)).toThrow('Duplicate');
    const detector = new InteractionDetector(registry, { trace: () => hit }, 2.2);
    expect(detector.detect('actor', { x: 0, y: 0, z: 0 }, 0, 0)).toBeNull();
    hit = 'sample';
    const prompt = detector.detect('actor', { x: 0, y: 0, z: 0 }, 0, 0)!;
    active = false;
    expect(detector.commit('actor', prompt)).toBe(false);
    unregister();
    unregister();
    active = true;
    registry.register(entry);
    unregister(); // An old disposer must not remove a newer registration, even for the same object.
    expect(registry.get('sample')).toBeDefined();
    expect(detector.commit('actor', prompt)).toBe(false);
    registry.clear();
    expect(detector.commit('actor', prompt)).toBe(false);
  });
});
