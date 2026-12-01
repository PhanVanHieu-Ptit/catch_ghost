import { describe, expect, it } from 'vitest';
import { gamepadActions, heldGamepadActions } from './input.js';
describe('standard controller menu input', () => {
  it('fires confirm only on a new press, then permits the next press after release', () => {
    const pressed = [true];
    expect(gamepadActions(pressed, [], new Set())).toEqual(['confirm']);
    const held = heldGamepadActions(pressed, []);
    expect(gamepadActions(pressed, [], held)).toEqual([]);
    const released = heldGamepadActions([], []);
    expect(gamepadActions(pressed, [], released)).toEqual(['confirm']);
  });
  it('applies an analog deadzone and standard d-pad/back mappings', () => {
    expect(gamepadActions([], [0.54, -0.54], new Set())).toEqual([]);
    expect(gamepadActions([], [0, 0.8], new Set())).toEqual(['next']);
    expect(gamepadActions([], [-0.8, 0], new Set())).toEqual(['decrease']);
    const buttons = Array<boolean>(16).fill(false);
    buttons[1] = true;
    buttons[12] = true;
    expect(gamepadActions(buttons, [], new Set())).toEqual(['back', 'previous']);
  });
});
