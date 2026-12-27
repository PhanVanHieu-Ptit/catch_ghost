import type { Bindings } from '../config/controls.js';
import type { MiniIntent } from '@da-hanh/game-core';
import { gamepadIntent } from './gamepad.js';
export class MiniInput {
  private readonly keys = new Set<string>();
  private readonly fingers = new Map<number, 'sprint'>();
  private stick: { id: number; x: number; y: number } | null = null;
  private readonly commands = new Set<'interact' | 'use' | 'drop'>();
  private cleanup: (() => void) | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private padButtons = { interact: false, drop: false };
  enabled = false;
  constructor(public bindings: Bindings) {}
  attach(canvas: HTMLCanvasElement) {
    this.dispose();
    this.canvas = canvas;
    canvas.tabIndex = 0;
    this.enabled = true;
    const down = (e: KeyboardEvent) => {
      if (!this.enabled || e.defaultPrevented || (e.repeat && !this.keys.has(e.code))) return;
      if (e.target instanceof Element && e.target.closest('input,select,textarea,button,dialog'))
        return;
      const actions = Object.entries(this.bindings)
        .filter(([, codes]) => codes.includes(e.code))
        .map(([key]) => key);
      if (
        !actions.some((a) =>
          ['forward', 'back', 'left', 'right', 'sprint', 'interact', 'use', 'drop'].includes(a),
        )
      )
        return;
      e.preventDefault();
      this.keys.add(e.code);
      if (!e.repeat)
        for (const action of actions)
          if (action === 'interact' || action === 'use' || action === 'drop')
            this.commands.add(action);
    };
    const up = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    this.cleanup = () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
    canvas.focus({ preventScroll: true });
  }
  focus() {
    this.canvas?.focus({ preventScroll: true });
  }
  joystick(id: number, x: number, y: number) {
    if (!this.enabled || (this.stick && this.stick.id !== id)) return;
    this.stick = { id, x, y };
  }
  press(id: number, action: 'sprint') {
    if (this.enabled) this.fingers.set(id, action);
  }
  release(id: number) {
    if (this.stick?.id === id) this.stick = null;
    this.fingers.delete(id);
  }
  command(action: 'interact' | 'use' | 'drop') {
    if (this.enabled) this.commands.add(action);
  }
  sample(): MiniIntent {
    const blank = { x: 0, y: 0, sprint: false, interact: false, light: false, drop: false };
    if (!this.enabled) return blank;
    const held = (a: keyof Bindings) => this.bindings[a].some((c) => this.keys.has(c));
    const pad =
      typeof navigator.getGamepads === 'function'
        ? Array.from(navigator.getGamepads()).find((p) => p?.connected)
        : undefined;
    const game = pad ? gamepadIntent(pad, 1 / 30) : null;
    const intent = {
      x: (held('right') ? 1 : 0) - (held('left') ? 1 : 0) + (this.stick?.x ?? 0) + (game?.x ?? 0),
      y: (held('back') ? 1 : 0) - (held('forward') ? 1 : 0) + (this.stick?.y ?? 0) + (game?.z ?? 0),
      sprint: held('sprint') || this.fingers.size > 0 || !!game?.sprint,
      interact: this.commands.has('interact') || (!!game?.interact && !this.padButtons.interact),
      light: this.commands.has('use'),
      drop: this.commands.has('drop') || (!!game?.drop && !this.padButtons.drop),
    };
    this.padButtons = { interact: !!game?.interact, drop: !!game?.drop };
    this.commands.clear();
    return intent;
  }
  reset() {
    this.keys.clear();
    this.stick = null;
    this.fingers.clear();
    this.commands.clear();
    this.padButtons = { interact: false, drop: false };
  }
  dispose() {
    this.cleanup?.();
    this.cleanup = null;
    this.canvas = null;
    this.enabled = false;
    this.reset();
  }
}
