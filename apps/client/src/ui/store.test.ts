import { beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultPreferences, parsePreferences, useUiStore } from './store.js';
describe('interface preferences', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn() });
    useUiStore.setState({
      ...defaultPreferences,
      screen: 'main',
      previousScreen: 'main',
      ready: false,
      storageFailed: false,
    });
  });
  it('recovers invalid saved preferences and bounds the text scale', () => {
    expect(parsePreferences(null)).toEqual(defaultPreferences);
    expect(parsePreferences({ locale: 'xx', uiScale: Infinity, captions: 'no' })).toEqual(
      defaultPreferences,
    );
    expect(parsePreferences({ locale: 'en', uiScale: 7, highContrast: true })).toMatchObject({
      locale: 'en',
      uiScale: 1.5,
      highContrast: true,
    });
    expect(parsePreferences({ uiScale: -0.1 }).uiScale).toBe(0.8);
  });
  it('saves actual UI preferences and reports unavailable storage without losing the setting', () => {
    useUiStore.getState().setPreferences({ reducedMotion: true });
    expect(localStorage.setItem).toHaveBeenCalledWith(
      'dh.interface.preferences.v1',
      expect.stringContaining('"reducedMotion":true'),
    );
    vi.stubGlobal('localStorage', {
      setItem: () => {
        throw new Error('Storage unavailable');
      },
    });
    useUiStore.getState().setLocale('en');
    expect(useUiStore.getState()).toMatchObject({ locale: 'en', storageFailed: true });
  });
  it('invalidates readiness after changing profession or mission', () => {
    useUiStore.getState().setReady(true);
    useUiStore.getState().selectCharacter(1);
    expect(useUiStore.getState().ready).toBe(false);
    useUiStore.getState().setReady(true);
    useUiStore.getState().selectMission('orientation');
    expect(useUiStore.getState().ready).toBe(false);
  });
  it('returns from settings and inventory to the invoking HUD', () => {
    useUiStore.getState().navigate('hud');
    useUiStore.getState().navigate('settings');
    useUiStore.getState().back();
    expect(useUiStore.getState().screen).toBe('hud');
    useUiStore.getState().navigate('inventory');
    useUiStore.getState().back();
    expect(useUiStore.getState().screen).toBe('hud');
  });
});

it('migrates old preferences safely and persists visual quality and independent accessibility settings', () => {
  expect(parsePreferences({ locale: 'en' })).toMatchObject({
    quality: 'medium',
    reducedFlashes: true,
    cameraShake: false,
  });
  expect(
    parsePreferences({ quality: 'ultra', cameraShake: 'yes', reducedFlashes: null }),
  ).toMatchObject({ quality: 'medium', cameraShake: false, reducedFlashes: true });
  useUiStore
    .getState()
    .setPreferences({ quality: 'high', reducedFlashes: false, cameraShake: true });
  expect(useUiStore.getState()).toMatchObject({
    quality: 'high',
    reducedFlashes: false,
    cameraShake: true,
  });
});
