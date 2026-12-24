import { AudioMixer } from '../ui/AudioMixer';
import { useUiStore } from '../ui/store';
import type { LiteCopyKey } from '../i18n/lite';
import { KeyBindings } from '../ui/KeyBindings';

/** Shared preparation/pause preferences; all controls affect the existing solo session. */
export function LiteSettings({ t }: { t(key: LiteCopyKey): string }) {
  const locale = useUiStore((s) => s.locale),
    sensitivity = useUiStore((s) => s.sensitivity),
    reduced = useUiStore((s) => s.reducedMotion),
    captions = useUiStore((s) => s.captions),
    setLocale = useUiStore((s) => s.setLocale),
    setPreferences = useUiStore((s) => s.setPreferences);
  return (
    <>
      <label>
        {t('language')}
        <select
          value={locale}
          onChange={(event) => setLocale(event.target.value === 'en' ? 'en' : 'vi')}
        >
          <option value="vi">Tiếng Việt</option>
          <option value="en">English</option>
        </select>
      </label>
      <label>
        {t('sensitivity')}
        <input
          type="range"
          min={0.2}
          max={2}
          step={0.1}
          value={sensitivity}
          onChange={(event) => setPreferences({ sensitivity: Number(event.target.value) })}
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={reduced}
          onChange={(event) => setPreferences({ reducedMotion: event.target.checked })}
        />
        {t('reducedMotion')}
      </label>
      <label>
        <input
          type="checkbox"
          checked={captions}
          onChange={(event) => setPreferences({ captions: event.target.checked })}
        />
        {t('captions')}
      </label>
      <AudioMixer />
      <p>{t('controls')}</p>
      <KeyBindings
        actions={[
          'forward',
          'back',
          'left',
          'right',
          'sprint',
          'crouch',
          'jump',
          'interact',
          'drop',
          'use',
        ]}
      />
    </>
  );
}
