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

it('supports analog joystick plus independent look, sprint, crouch and single jump edges', () => {
  const input = new InputManager();
  input.joystick(1, 0.3, -0.4);
  input.touch(2, 'sprint');
  input.touch(3, 'jump');
  input.look(50, 20);
  const state = input.sample();
  expect(state.moveX).toBeCloseTo(0.3);
  expect(state.moveZ).toBeCloseTo(-0.4);
  expect(state.sprint).toBe(true);
  expect(state.jump).toBe(true);
  expect(state.yaw).toBeCloseTo(-0.1);
  state.jump = false;
  expect(input.sample().jump).toBe(false);
  input.release(3);
  input.release(2);
  expect(input.sample().moveZ).toBeCloseTo(-0.4);
  expect(input.sample().sprint).toBe(false);
  input.release(1);
  expect(input.sample().moveZ).toBe(0);
  input.joystick(4, 3, 4);
  expect(Math.hypot(input.sample().moveX, input.sample().moveZ)).toBeCloseTo(1);
  input.setEnabled(false);
  input.look(100, 100);
  input.joystick(5, 1, 1);
  input.touch(6, 'jump');
  expect(input.sample().yaw).toBeCloseTo(-0.1);
  expect(input.sample().jump).toBe(false);
  expect(input.sample().moveX).toBe(0);
});

it('rejects conflicting bindings and resets latched actions on focus loss', () => {
  const input = new InputManager();
  expect(input.rebind('jump', 'KeyE')).toBe(false);
  expect(input.rebind('jump', 'Escape')).toBe(false);
  expect(input.rebind('jump', 'KeyJ')).toBe(true);
  expect(input.bindings.jump).toEqual(['KeyJ']);
  input.sprintToggle = true;
  input.crouchToggle = true;
  input.touch(1, 'sprint');
  input.release(1);
  input.touch(2, 'crouch');
  input.release(2);
  expect(input.sample().sprint).toBe(true);
  expect(input.sample().crouch).toBe(true);
  input.touch(3, 'sprint');
  input.release(3);
  expect(input.sample().sprint).toBe(false);
  input.reset();
  expect(input.sample().crouch).toBe(false);
});

it('maps object actions as single edges and clears all pending commands on disable/reset', () => {
  const input = new InputManager();
  for (const action of ['drop', 'place', 'rotate', 'rotateBack', 'inspect', 'use'] as const) {
    input.touch(1, action);
    expect(input.sample()[action]).toBe(true);
    input.state[action] = false;
    expect(input.sample()[action]).toBe(false);
    input.release(1);
    input.command(action);
    input.setEnabled(false);
    expect(input.sample()[action]).toBe(false);
    input.command(action);
    expect(input.sample()[action]).toBe(false);
    input.setEnabled(true);
  }
  expect(input.rebind('drop', 'KeyE')).toBe(false);
  expect(input.rebind('drop', 'KeyH')).toBe(true);
});
