import type { EngineInput } from '@da-hanh/game-core';

/** Keyboard, mouse and independent touch pointers feed one reusable intent. */
export class InputManager {
  readonly state: EngineInput = { moveX: 0, moveZ: 0, yaw: 0, pitch: 0, interact: false };
  sensitivity = 1;
  private readonly keys = new Set<string>();
  private readonly pointers = new Map<number, string>();
  private canvas: HTMLCanvasElement | null = null;
  private drag: number | null = null;
  private lastX = 0;
  private lastY = 0;
  private enabled = true;
  private detach: (() => void) | undefined;
  private readonly allowed = new Set([
    'KeyW',
    'KeyA',
    'KeyS',
    'KeyD',
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'KeyE',
  ]);
  attach(canvas: HTMLCanvasElement): void {
    this.detach?.();
    this.canvas = canvas;
    canvas.tabIndex = 0;
    const keydown = (event: KeyboardEvent) => {
      if (!this.enabled || document.activeElement !== canvas || !this.allowed.has(event.code))
        return;
      event.preventDefault();
      this.keys.add(event.code);
      if (event.code === 'KeyE' && !event.repeat) this.state.interact = true;
    };
    const keyup = (event: KeyboardEvent) => this.keys.delete(event.code);
    const down = (event: PointerEvent) => {
      if (!this.enabled) return;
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
      const x = locked ? event.movementX : event.clientX - this.lastX;
      const y = locked ? event.movementY : event.clientY - this.lastY;
      this.state.yaw = (this.state.yaw - x * 0.002 * this.sensitivity) % (Math.PI * 2);
      this.state.pitch = Math.max(
        -1.4,
        Math.min(1.4, this.state.pitch - y * 0.002 * this.sensitivity),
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
  private held(a: string, b: string, touch: string): boolean {
    if (this.keys.has(a) || this.keys.has(b)) return true;
    for (const action of this.pointers.values()) if (action === touch) return true;
    return false;
  }
  sample(): EngineInput {
    this.state.moveX =
      Number(this.held('KeyD', 'ArrowRight', 'right')) -
      Number(this.held('KeyA', 'ArrowLeft', 'left'));
    this.state.moveZ =
      Number(this.held('KeyS', 'ArrowDown', 'back')) -
      Number(this.held('KeyW', 'ArrowUp', 'forward'));
    return this.state;
  }
  touch(id: number, action: string): void {
    if (this.enabled) this.pointers.set(id, action);
  }
  release(id: number): void {
    this.pointers.delete(id);
  }
  interact(): void {
    if (this.enabled) this.state.interact = true;
  }
  setSensitivity(value: number): void {
    this.sensitivity = Math.min(2, Math.max(0.2, value));
  }
  focus(): void {
    this.canvas?.focus({ preventScroll: true });
  }
  async lock(): Promise<boolean> {
    if (!this.canvas || !this.enabled) return false;
    this.canvas.focus({ preventScroll: true });
    try {
      await this.canvas.requestPointerLock();
      return true;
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
    this.keys.clear();
    this.pointers.clear();
    this.drag = null;
    this.state.moveX = 0;
    this.state.moveZ = 0;
    this.state.interact = false;
  }
  dispose(): void {
    this.setEnabled(false);
    this.detach?.();
    this.detach = undefined;
    this.canvas = null;
  }
}
