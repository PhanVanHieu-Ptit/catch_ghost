import { describe, expect, it, vi } from 'vitest';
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

it('sanitizes joystick axes before normalization without poisoning the other axis', () => {
  const input = new InputManager();
  input.joystick(1, NaN, -0.5);
  expect(input.sample().moveX).toBe(0);
  expect(input.sample().moveZ).toBe(-0.5);
  input.joystick(1, 0.5, Infinity);
  expect(input.sample().moveX).toBe(0.5);
  expect(input.sample().moveZ).toBe(0);
});

it('maps WASD/arrows, ignores UI focus, clears blur/menu input and requires a fresh press on resume', () => {
  const canvas = Object.assign(new EventTarget(), { tabIndex: -1 });
  const document = Object.assign(new EventTarget(), {
    activeElement: canvas as EventTarget,
    pointerLockElement: null,
  });
  const window = new EventTarget();
  vi.stubGlobal('document', document);
  vi.stubGlobal('window', window);
  const input = new InputManager();
  const key = (type: string, code: string, repeat = false) =>
    window.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { code, repeat }));
  try {
    input.attach(canvas as unknown as HTMLCanvasElement);
    for (const [code, x, z] of [
      ['KeyW', 0, -1],
      ['ArrowUp', 0, -1],
      ['KeyS', 0, 1],
      ['ArrowDown', 0, 1],
      ['KeyA', -1, 0],
      ['ArrowLeft', -1, 0],
      ['KeyD', 1, 0],
      ['ArrowRight', 1, 0],
    ] as const) {
      key('keydown', code);
      expect(input.sample()).toMatchObject({ moveX: x, moveZ: z });
      key('keyup', code);
      expect(input.sample()).toMatchObject({ moveX: 0, moveZ: 0 });
    }
    key('keydown', 'KeyW');
    key('keydown', 'KeyE');
    window.dispatchEvent(new Event('blur'));
    expect(input.sample()).toMatchObject({ moveZ: 0, interact: false });
    key('keydown', 'KeyW', true);
    expect(input.sample().moveZ).toBe(0);
    key('keyup', 'KeyW');
    key('keydown', 'KeyW');
    expect(input.sample().moveZ).toBe(-1);
    input.setEnabled(false);
    key('keydown', 'ArrowRight');
    input.setEnabled(true);
    key('keydown', 'ArrowRight', true);
    expect(input.sample()).toMatchObject({ moveX: 0, moveZ: 0 });
    document.activeElement = new EventTarget();
    canvas.dispatchEvent(new Event('blur'));
    key('keydown', 'KeyS');
    expect(input.sample().moveZ).toBe(0);
    document.activeElement = canvas;
    key('keydown', 'KeyD');
    expect(input.sample().moveX).toBe(1);
    input.dispose();
    key('keydown', 'KeyW');
    expect(input.sample()).toMatchObject({ moveX: 0, moveZ: 0 });
  } finally {
    input.dispose();
    vi.unstubAllGlobals();
  }
});
