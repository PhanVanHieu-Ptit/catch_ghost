import { expect, it } from 'vitest';
import { gamepadIntent } from './gamepad.js';
import { defaultBindings, parseBindings, rebindKeys } from '../config/controls.js';
it('filters stick drift and nonfinite axes, bounds look after stalls and maps accessible actions', () => {
  const buttons = Array.from({ length: 11 }, (_, i) => ({
    pressed: i === 2 || i === 10,
    touched: false,
    value: 0,
  }));
  expect(gamepadIntent({ axes: [0.1, -1, NaN, Infinity], buttons }, 10)).toMatchObject({
    x: 0,
    z: -1,
    lookX: 0,
    lookY: 0,
    interact: true,
    sprint: true,
  });
  const sixty = gamepadIntent({ axes: [0, 0, 1, -1], buttons }, 1 / 60);
  const thirty = gamepadIntent({ axes: [0, 0, 1, -1], buttons }, 1 / 30);
  expect(thirty.lookX).toBe(sixty.lookX * 2);
  expect(gamepadIntent({ axes: [0, 0, 1, -1], buttons }, 10).lookX).toBe(45);
});
it('migrates malformed bindings atomically, rejects conflicts and round-trips a valid remap', () => {
  expect(parseBindings({ forward: ['KeyX'] })).toEqual(defaultBindings);
  expect(rebindKeys(defaultBindings, 'jump', 'KeyE')).toBeNull();
  expect(rebindKeys(defaultBindings, 'jump', 'Escape')).toBeNull();
  const mapped = rebindKeys(defaultBindings, 'jump', 'KeyJ')!;
  expect(parseBindings(mapped)).toEqual(mapped);
  expect(parseBindings({ ...mapped, forward: ['KeyJ'] })).toEqual(defaultBindings);
});
