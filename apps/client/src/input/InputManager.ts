import { gamepadIntent } from './gamepad.js';
import type { EngineInput } from '@da-hanh/game-core';

import { defaultBindings, type Bindings, type InputAction } from '../config/controls.js';
export { defaultBindings, type Bindings, type InputAction } from '../config/controls.js';
const actions = Object.keys(defaultBindings) as InputAction[];

/** Devices produce intents only; this mapping can be replaced without changing the motor. */
export class InputManager {
  readonly state: EngineInput = {
    moveX: 0,
    moveZ: 0,
    yaw: 0,
    pitch: 0,
    interact: false,
    sprint: false,
    crouch: false,
    jump: false,
  };
  readonly bindings: Bindings = structuredClone(defaultBindings);
  sensitivity = 1;
  sprintToggle = false;
  crouchToggle = false;
  private sprintLatched = false;
  private crouchLatched = false;
  private readonly keys = new Set<string>();
  private readonly pointers = new Map<number, InputAction>();
  private joystickId: number | null = null;
  private joystickX = 0;
  private joystickZ = 0;
  private canvas: HTMLCanvasElement | null = null;
  private drag: number | null = null;
  private lastX = 0;
  private lastY = 0;
  private enabled = true;
  private gamepadLast = 0;
  private gamepadHeld = new Set<string>();
  private detach: (() => void) | undefined;
  setToggle(action: 'sprint' | 'crouch', value: boolean): void {
    this.reset();
    if (action === 'sprint') this.sprintToggle = value;
    else this.crouchToggle = value;
  }
  rebind(action: InputAction, code: string): boolean {
    if (
      !/^(Key[A-Z]|Digit[0-9]|Space|Shift(Left|Right)|Control(Left|Right)|Alt(Left|Right)|Arrow(Up|Down|Left|Right))$/.test(
        code,
      ) ||
      actions.some((other) => other !== action && this.bindings[other].includes(code))
    )
      return false;
    this.reset();
    this.bindings[action] = [code];
    return true;
  }
  private press(action: InputAction): void {
    if (['interact', 'drop', 'place', 'rotate', 'rotateBack', 'inspect', 'use'].includes(action))
      this.command(
        action as 'interact' | 'drop' | 'place' | 'rotate' | 'rotateBack' | 'inspect' | 'use',
      );
    if (action === 'jump') this.state.jump = true;
    if (action === 'sprint' && this.sprintToggle) this.sprintLatched = !this.sprintLatched;
    if (action === 'crouch' && this.crouchToggle) this.crouchLatched = !this.crouchLatched;
  }
  attach(canvas: HTMLCanvasElement): void {
    this.detach?.();
    this.reset();
    this.canvas = canvas;
    canvas.tabIndex = 0;
    const keydown = (event: KeyboardEvent) => {
      if (!this.enabled || document.activeElement !== canvas) return;
      const action = actions.find((action) => this.bindings[action].includes(event.code));
      if (!action) return;
      event.preventDefault();
      // A held key may keep repeating after blur/menu reset. Require a new press.
      if (event.repeat && !this.keys.has(event.code)) return;
      if (!event.repeat && !this.held(action)) this.press(action);
      this.keys.add(event.code);
    };
    const keyup = (event: KeyboardEvent) => this.keys.delete(event.code);
    const down = (event: PointerEvent) => {
      if (!this.enabled || (event.pointerType === 'mouse' && event.button !== 0)) return;
      // One look finger; joystick/buttons own their independent pointers.
      if (this.drag !== null) return;
      canvas.focus({ preventScroll: true });
      this.drag = event.pointerId;
      this.lastX = event.clientX;
      this.lastY = event.clientY;
      canvas.setPointerCapture(event.pointerId);
    };
    const move = (event: PointerEvent) => {
      if (!this.enabled) return;
      const locked = document.pointerLockElement === canvas;
      if (!locked && this.drag !== event.pointerId) return;
      this.look(
        locked ? event.movementX : event.clientX - this.lastX,
        locked ? event.movementY : event.clientY - this.lastY,
      );
      this.lastX = event.clientX;
      this.lastY = event.clientY;
    };
    const up = (event: PointerEvent) => {
      if (this.drag === event.pointerId) this.drag = null;
    };
    const reset = () => this.reset();
    const lockChange = () => {
      if (document.pointerLockElement !== canvas) this.reset();
    };
    window.addEventListener('keydown', keydown);
    window.addEventListener('keyup', keyup);
    window.addEventListener('blur', reset);
    document.addEventListener('visibilitychange', reset);
    document.addEventListener('pointerlockchange', lockChange);
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('lostpointercapture', up);
    canvas.addEventListener('blur', reset);
    this.detach = () => {
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('keyup', keyup);
      window.removeEventListener('blur', reset);
      document.removeEventListener('visibilitychange', reset);
      document.removeEventListener('pointerlockchange', lockChange);
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      canvas.removeEventListener('lostpointercapture', up);
      canvas.removeEventListener('blur', reset);
    };
  }
  look(x: number, y: number): void {
    if (!this.enabled || !Number.isFinite(x) || !Number.isFinite(y)) return;
    this.state.yaw = (this.state.yaw - x * 0.002 * this.sensitivity) % (Math.PI * 2);
    this.state.pitch = Math.max(
      -1.4,
      Math.min(1.4, this.state.pitch - y * 0.002 * this.sensitivity),
    );
  }
  private held(action: InputAction): boolean {
    if (this.bindings[action].some((key) => this.keys.has(key))) return true;
    for (const held of this.pointers.values()) if (held === action) return true;
    return false;
  }
  sample(): EngineInput {
    const now = performance.now();
    const elapsed = this.gamepadLast ? (now - this.gamepadLast) / 1000 : 0;
    this.gamepadLast = now;
    const pad =
      this.enabled &&
      this.canvas &&
      typeof document !== 'undefined' &&
      document.activeElement === this.canvas &&
      typeof navigator !== 'undefined' &&
      navigator.getGamepads
        ? [...navigator.getGamepads()].find((p) => p?.connected && p.mapping === 'standard')
        : null;
    const gamepad = pad ? gamepadIntent(pad, elapsed) : null;
    if (gamepad) {
      this.look(gamepad.lookX, gamepad.lookY);
      for (const action of ['jump', 'interact', 'drop'] as const) {
        if (gamepad[action] && !this.gamepadHeld.has(action)) this.press(action);
      }
      this.gamepadHeld = new Set(
        ['jump', 'interact', 'drop'].filter(
          (action) => gamepad[action as 'jump' | 'interact' | 'drop'],
        ),
      );
    } else this.gamepadHeld.clear();
    this.state.moveX = Math.max(
      -1,
      Math.min(
        1,
        this.joystickX + (gamepad?.x ?? 0) + Number(this.held('right')) - Number(this.held('left')),
      ),
    );
    this.state.moveZ = Math.max(
      -1,
      Math.min(
        1,
        this.joystickZ +
          (gamepad?.z ?? 0) +
          Number(this.held('back')) -
          Number(this.held('forward')),
      ),
    );
    this.state.sprint = this.sprintToggle
      ? this.sprintLatched
      : this.held('sprint') || (gamepad?.sprint ?? false);
    this.state.crouch = this.crouchToggle
      ? this.crouchLatched
      : this.held('crouch') || (gamepad?.crouch ?? false);
    return this.state;
  }
  joystick(id: number, x: number, z: number): void {
    if (!this.enabled || (this.joystickId !== null && this.joystickId !== id)) return;
    this.joystickId = id;
    x = Number.isFinite(x) ? x : 0;
    z = Number.isFinite(z) ? z : 0;
    const length = Math.max(1, Math.hypot(x, z));
    this.joystickX = x / length;
    this.joystickZ = z / length;
  }
  touch(id: number, action: InputAction): void {
    if (!this.enabled) return;
    if (!this.held(action)) this.press(action);
    this.pointers.set(id, action);
  }
  release(id: number): void {
    this.pointers.delete(id);
    if (this.joystickId === id) {
      this.joystickId = null;
      this.joystickX = 0;
      this.joystickZ = 0;
    }
  }
  command(
    action: 'interact' | 'drop' | 'place' | 'rotate' | 'rotateBack' | 'inspect' | 'use' | 'jump',
  ): void {
    if (this.enabled) this.state[action] = true;
  }
  interact(): void {
    if (this.enabled) this.state.interact = true;
  }
  setSensitivity(value: number): void {
    if (Number.isFinite(value)) this.sensitivity = Math.min(2, Math.max(0.2, value));
  }
  focus(): void {
    this.canvas?.focus({ preventScroll: true });
  }
  async lock(): Promise<boolean> {
    if (!this.canvas || !this.enabled) return false;
    this.canvas.focus({ preventScroll: true });
    try {
      await this.canvas.requestPointerLock();
      return document.pointerLockElement === this.canvas;
    } catch {
      return false;
    }
  }
  setEnabled(value: boolean): void {
    this.enabled = value;
    if (!value) {
      this.reset();
      if (this.canvas && document.pointerLockElement === this.canvas) document.exitPointerLock();
    }
  }
  reset(): void {
    this.gamepadLast = 0;
    this.gamepadHeld.clear();
    this.keys.clear();
    this.pointers.clear();
    this.joystickId = null;
    this.joystickX = 0;
    this.joystickZ = 0;
    this.drag = null;
    this.sprintLatched = false;
    this.crouchLatched = false;
    Object.assign(this.state, {
      moveX: 0,
      moveZ: 0,
      interact: false,
      drop: false,
      place: false,
      rotate: false,
      rotateBack: false,
      inspect: false,
      use: false,
      sprint: false,
      crouch: false,
      jump: false,
    });
  }
  dispose(): void {
    this.setEnabled(false);
    this.detach?.();
    this.detach = undefined;
    this.canvas = null;
  }
}
