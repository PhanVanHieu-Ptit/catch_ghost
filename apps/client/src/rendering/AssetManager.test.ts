import { afterEach, expect, it, vi } from 'vitest';
import { prototypeDefinition } from '@da-hanh/content';
import { AssetManager } from './AssetManager.js';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('clears the preload deadline immediately on dispose, even if a pending decoder/fetch settles late', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('window', { setTimeout, clearTimeout });
  let reject!: (reason: Error) => void;
  let signal: AbortSignal | undefined;
  vi.stubGlobal(
    'fetch',
    vi.fn((_url: string, options: RequestInit) => {
      signal = options.signal ?? undefined;
      return new Promise<Response>((_resolve, fail) => {
        reject = fail;
      });
    }),
  );
  const assets = new AssetManager();
  const pending = assets.preload(prototypeDefinition);
  const rejected = expect(pending).rejects.toThrow('late cancellation');
  expect(vi.getTimerCount()).toBe(1);
  assets.dispose();
  expect(signal?.aborted).toBe(true);
  expect(vi.getTimerCount()).toBe(0);
  assets.dispose();
  reject(new Error('late cancellation'));
  await rejected;
  await expect(assets.preload(prototypeDefinition)).rejects.toThrow('cancelled');
  expect(vi.getTimerCount()).toBe(0);
});
