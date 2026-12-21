import { afterEach, describe, expect, it, vi } from 'vitest';
import { SessionLifecycle } from './SessionLifecycle.js';
import { bindSessionRuntime } from './bindSessionRuntime.js';

let current: SessionLifecycle | undefined;
function begin() {
  current = SessionLifecycle.begin(new AbortController().signal);
  return current;
}
afterEach(() => {
  current?.dispose();
  vi.unstubAllGlobals();
});

describe('session transition policy', () => {
  it('rejects invalid/duplicate transitions without notifying, and preserves the exact resume phase', () => {
    const s = begin();
    expect(s.store.getInitialState().state).toBe('BOOT');
    expect(s.state).toBe('LOADING');
    const listener = vi.fn();
    const stop = s.store.subscribe(listener);
    expect(s.transition('PLAYING')).toBe(false);
    expect(s.transition('LOADING')).toBe(false);
    expect(listener).not.toHaveBeenCalled();
    s.transition('READY');
    s.start();
    s.transition('EXTRACTING');
    s.setPaused(true);
    expect(s.store.getState()).toEqual({ state: 'PAUSED', resumeState: 'EXTRACTING' });
    expect(s.transition('PLAYING')).toBe(false);
    s.setPaused(false);
    expect(s.state).toBe('EXTRACTING');
    // Canceling extraction returns to play; it does not finish the run.
    expect(s.transition('PLAYING')).toBe(true);
    s.transition('RESULT');
    expect(s.start()).toBe(false);
    s.setPaused(false);
    expect(s.transition('EXTRACTING')).toBe(false);
    expect(s.state).toBe('RESULT');
    s.dispose();
    expect(s.transition('LOADING')).toBe(false);
    stop();
  });

  it('releases the exclusive lease on errors, even if one resource cleanup throws', () => {
    const s = begin(),
      cleanup = vi.fn();
    s.resources.defer(cleanup);
    s.resources.defer(() => {
      throw new Error('cleanup failure');
    });
    expect(() => s.fail()).toThrow('Resource cleanup failed');
    expect(cleanup).toHaveBeenCalledOnce();
    expect(s.state).toBe('ERROR');
    expect(s.start()).toBe(false);
    s.dispose();
    const next = begin();
    s.dispose();
    expect(() => SessionLifecycle.begin(new AbortController().signal)).toThrow('already active');
    next.dispose();
  });
});

describe('browser session suspension', () => {
  it('freezes input/clock/audio on blur or hidden tab, requires explicit resume, resets gestures on resize and removes listeners', () => {
    const win = new EventTarget(),
      doc = Object.assign(new EventTarget(), { hidden: false });
    vi.stubGlobal('window', win);
    vi.stubGlobal('document', doc);
    const removeWindow = vi.spyOn(win, 'removeEventListener');
    const removeDocument = vi.spyOn(doc, 'removeEventListener');
    const runtime = {
      loop: { setPaused: vi.fn() },
      input: { setEnabled: vi.fn(), reset: vi.fn() },
      audio: { setScenePaused: vi.fn() },
    };
    const s = begin();
    s.transition('READY');
    bindSessionRuntime(s, runtime);
    s.start();
    win.dispatchEvent(new Event('blur'));
    expect(s.state).toBe('PAUSED');
    expect(runtime.loop.setPaused).toHaveBeenLastCalledWith(true);
    expect(runtime.input.setEnabled).toHaveBeenLastCalledWith(false);
    expect(runtime.audio.setScenePaused).toHaveBeenLastCalledWith(true);
    win.dispatchEvent(new Event('focus'));
    expect(s.state).toBe('PAUSED');
    s.setPaused(false);
    expect(runtime.loop.setPaused).toHaveBeenLastCalledWith(false);
    doc.hidden = true;
    doc.dispatchEvent(new Event('visibilitychange'));
    expect(s.state).toBe('PAUSED');
    doc.hidden = false;
    doc.dispatchEvent(new Event('visibilitychange'));
    expect(s.state).toBe('PAUSED');
    s.setPaused(false);
    win.dispatchEvent(new Event('resize'));
    expect(runtime.input.reset).toHaveBeenCalledOnce();
    expect(s.state).toBe('PLAYING');
    s.dispose();
    expect(removeWindow.mock.calls.map(([name]) => name)).toEqual(['blur', 'resize']);
    expect(removeDocument.mock.calls.map(([name]) => name)).toEqual(['visibilitychange']);
    vi.clearAllMocks();
    win.dispatchEvent(new Event('blur'));
    win.dispatchEvent(new Event('resize'));
    doc.hidden = true;
    doc.dispatchEvent(new Event('visibilitychange'));
    expect(runtime.input.reset).not.toHaveBeenCalled();
    expect(runtime.loop.setPaused).not.toHaveBeenCalled();
    expect(s.state).toBe('DISPOSED');
  });
});
