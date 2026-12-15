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
    parsePreferences({ quality: 'unknown', cameraShake: 'yes', reducedFlashes: null }),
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

it('migrates and persists independently bounded audio buses', () => {
  expect(parsePreferences({ locale: 'en' }).audioVolumes.master).toBe(0.4);
  expect(
    parsePreferences({
      audioVolumes: { master: 0, music: -1, sfx: 4, ambient: NaN, voice: 'loud' },
    }).audioVolumes,
  ).toEqual({ master: 0, music: 0, sfx: 1, ambient: 0.55, voice: 0.8 });
  const previous = useUiStore.getState().audioVolumes;
  useUiStore.getState().setPreferences({ audioVolumes: { ...previous, music: 0.17 } });
  expect(useUiStore.getState().audioVolumes).toEqual({ ...previous, music: 0.17 });
});

it('migrates and clamps gameplay preferences without losing custom keys when another preference changes', () => {
  expect(
    parsePreferences({ sensitivity: NaN, fieldOfView: Infinity, relaxed: 'yes' }),
  ).toMatchObject({ sensitivity: 1, fieldOfView: 70, relaxed: false });
  expect(parsePreferences({ sensitivity: -5, fieldOfView: 180, relaxed: true })).toMatchObject({
    sensitivity: 0.2,
    fieldOfView: 100,
    relaxed: true,
  });
  const bindings = structuredClone(defaultPreferences.bindings);
  bindings.jump = ['KeyJ'];
  useUiStore.getState().setPreferences({ bindings, sensitivity: 1.6, fieldOfView: 95 });
  useUiStore.getState().setPreferences({ captions: false });
  expect(useUiStore.getState()).toMatchObject({
    bindings,
    sensitivity: 1.6,
    fieldOfView: 95,
    captions: false,
  });
});

it('persists Ultra and opt-in adaptive resolution without enabling adaptation for old saves', () => {
  expect(parsePreferences({ quality: 'ultra' })).toMatchObject({
    quality: 'ultra',
    adaptiveResolution: false,
  });
  useUiStore.getState().setPreferences({ quality: 'ultra', adaptiveResolution: true });
  expect(useUiStore.getState()).toMatchObject({ quality: 'ultra', adaptiveResolution: true });
});
