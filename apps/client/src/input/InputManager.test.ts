import { describe, expect, it } from 'vitest';
import { InputManager } from './InputManager.js';
describe('input intents', () => {
  it('keeps touch pointers independent, reuses its intent and releases held actions on pause', () => {
    const input = new InputManager();
    input.touch(11, 'forward');
    input.touch(22, 'right');
    const intent = input.sample();
    expect(intent.moveZ).toBe(-1);
    expect(intent.moveX).toBe(1);
    input.release(11);
    expect(input.sample()).toBe(intent);
    expect(intent.moveZ).toBe(0);
    expect(intent.moveX).toBe(1);
    input.interact();
    expect(intent.interact).toBe(true);
    input.setEnabled(false);
    expect(input.sample().moveX).toBe(0);
    expect(intent.interact).toBe(false);
    input.touch(33, 'forward');
    input.interact();
    expect(input.sample().moveZ).toBe(0);
    expect(intent.interact).toBe(false);
  });
});
