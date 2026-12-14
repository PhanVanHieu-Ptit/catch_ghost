import { audioBuses } from '../audio/config.js';
import { useUiStore } from './store.js';
import { audioTranslate } from '../i18n/audio.js';

export function AudioMixer() {
  const { audioVolumes, setPreferences, locale } = useUiStore();
  return (
    <div className="audio-mixer">
      {audioBuses
        .filter((bus) => bus !== 'voice')
        .map((bus) => (
          <label className="setting-row" key={bus}>
            <span>
              {audioTranslate(locale, bus)} <output>{Math.round(audioVolumes[bus] * 100)}%</output>
            </span>
            <input
              aria-label={audioTranslate(locale, bus)}
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={audioVolumes[bus]}
              onChange={(e) =>
                setPreferences({ audioVolumes: { ...audioVolumes, [bus]: Number(e.target.value) } })
              }
            />
          </label>
        ))}
    </div>
  );
}
