import { useEffect, useRef, useState, useSyncExternalStore, type PropsWithChildren } from 'react';
import { AudioMixer } from '../ui/AudioMixer.js';
import {
  AudioManager,
  activeAudio,
  configureAudio,
  subscribeAudio,
  audioEnabled,
  setAudioEnabled,
  resumeAudio,
} from '../audio/AudioManager';
import { useUiStore } from '../ui/store';
import { audioTranslate } from '../i18n/audio';
import './audio.css';

/** One global opt-in and accessible signal surface; each scene owns its context and cleanup. */
export function AudioRoot({ children }: PropsWithChildren) {
  const manager = useSyncExternalStore(subscribeAudio, activeAudio, () => undefined);
  const preferences = useUiStore();
  const menu = useRef<AudioManager | null>(null);
  const [failed, setFailed] = useState(false);
  const [, refresh] = useState(0);
  const t = (key: Parameters<typeof audioTranslate>[1]) => audioTranslate(preferences.locale, key);
  useEffect(() => {
    configureAudio(preferences.audioVolumes);
  }, [preferences.audioVolumes]);
  useEffect(() => {
    const timer = window.setInterval(() => {
      activeAudio()?.update();
      refresh((v) => v + 1);
    }, 200);
    const gesture = (event: Event) => {
      if (!event.isTrusted || !audioEnabled() || document.hidden) return;
      const current = activeAudio() ?? (menu.current = new AudioManager());
      resumeAudio(current);
      if (
        event.type === 'click' &&
        event.target instanceof Element &&
        event.target.closest('button,[role="tab"]')
      )
        current?.play('ui', { caption: false });
    };
    const visibility = () => {
      if (document.hidden) activeAudio()?.pause();
    };
    window.addEventListener('click', gesture);
    window.addEventListener('keydown', gesture);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      clearInterval(timer);
      window.removeEventListener('click', gesture);
      window.removeEventListener('keydown', gesture);
      document.removeEventListener('visibilitychange', visibility);
      menu.current?.dispose();
      menu.current = null;
    };
  }, []);
  const signals = manager?.getSignals() ?? [];
  return (
    <>
      {children}
      <aside className="audio-dock" aria-label={t('audio')}>
        <details>
          <summary>
            {t('audio')} · {t(manager?.running ? 'running' : 'enable')}
          </summary>
          <button
            type="button"
            aria-pressed={manager?.running ?? false}
            onClick={(e) => {
              e.stopPropagation();
              const current = activeAudio() ?? (menu.current = new AudioManager());
              if (current.running) {
                void setAudioEnabled(false, current);
                setFailed(false);
              } else {
                void setAudioEnabled(true, current).then((ok) => {
                  setFailed(!ok);
                  refresh((v) => v + 1);
                });
              }
            }}
          >
            {t(manager?.running ? 'mute' : 'enable')}
          </button>
          <p role="status">
            {t(
              manager?.suspendedByScene
                ? 'paused'
                : manager?.running
                  ? 'running'
                  : failed
                    ? 'failed'
                    : 'locked',
            )}
          </p>
          <AudioMixer />
          <details>
            <summary>{t('diagnostics')}</summary>
            <output data-testid="audio-diagnostics">
              {t('voices')}: {manager?.diagnostics.voices ?? 0} / 24 · {t('beds')}:{' '}
              {manager?.diagnostics.beds ?? 0} / 5 · {t('buffers')}:{' '}
              {manager?.diagnostics.bufferBytes ?? 0} B
            </output>
          </details>
        </details>
        <div
          className="audio-signals"
          role="status"
          aria-live="polite"
          aria-label={t('signals')}
          aria-atomic="true"
        >
          {signals.map((signal) => (
            <div
              key={signal.id}
              className={`audio-signal audio-${signal.key}`}
              data-testid="audio-signal"
            >
              <strong>
                {t(signal.direction)} · {t(signal.key)}
              </strong>
              {preferences.captions && <span>{t(`${signal.key}Subtitle`)}</span>}
            </div>
          ))}
        </div>
      </aside>
    </>
  );
}
