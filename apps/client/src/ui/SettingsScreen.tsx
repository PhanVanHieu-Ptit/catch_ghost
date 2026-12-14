import { AudioMixer } from './AudioMixer';
import { useState } from 'react';
import { GameButton, GamePanel, GameTabs, ErrorState, StatusIndicator } from '@da-hanh/ui';
import { translate } from '@/i18n';
import { useUiStore, type Preferences } from './store';
export function SettingsScreen({ onReset, onCheck }: { onReset(): void; onCheck(): void }) {
  const state = useUiStore();
  const [tab, setTab] = useState<'accessibility' | 'display' | 'diagnostics'>('accessibility');
  const t = (key: Parameters<typeof translate>[1]) => translate(state.locale, key);
  const toggle = (
    key: 'reducedMotion' | 'reducedFlashes' | 'cameraShake' | 'highContrast' | 'captions',
  ) => state.setPreferences({ [key]: !state[key] } as Partial<Preferences>);
  return (
    <>
      <GameTabs<'accessibility' | 'display' | 'diagnostics'>
        panelId="settings-panel"
        label={t('settings')}
        tabs={(['accessibility', 'display', 'diagnostics'] as const).map((id) => ({
          id,
          label: t(id),
        }))}
        value={tab}
        onChange={setTab}
      />
      <div id="settings-panel" role="tabpanel" aria-label={t(tab)} className="settings-layout">
        <GamePanel title={t(tab)}>
          {tab === 'accessibility' && (
            <>
              <AudioMixer />
              {(
                [
                  'reducedMotion',
                  'reducedFlashes',
                  'cameraShake',
                  'highContrast',
                  'captions',
                ] as const
              ).map((key) => (
                <label className="setting-row" key={key}>
                  <span>
                    <strong>{t(key)}</strong>
                    <span>{t(`${key}Desc`)}</span>
                  </span>
                  <input
                    type="checkbox"
                    role="switch"
                    checked={state[key]}
                    onChange={() => toggle(key)}
                  />
                </label>
              ))}
            </>
          )}
          {tab === 'display' && (
            <>
              <label className="setting-row">
                <strong>{t('visualQuality')}</strong>
                <select
                  aria-label={t('visualQuality')}
                  value={state.quality}
                  onChange={(e) =>
                    state.setPreferences({
                      quality:
                        e.target.value === 'low'
                          ? 'low'
                          : e.target.value === 'high'
                            ? 'high'
                            : 'medium',
                    })
                  }
                >
                  {(['low', 'medium', 'high'] as const).map((q) => (
                    <option key={q} value={q}>
                      {t(`visual${q}`)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="setting-row">
                <span>
                  <strong>{t('language')}</strong>
                </span>
                <select
                  aria-label={t('language')}
                  value={state.locale}
                  onChange={(event) => state.setLocale(event.target.value === 'en' ? 'en' : 'vi')}
                >
                  <option value="vi">Tiếng Việt</option>
                  <option value="en">English</option>
                </select>
              </label>
              <label className="setting-row">
                <span>
                  <strong>{t('uiScale')}</strong>
                  <span>{Math.round(state.uiScale * 100)}%</span>
                </span>
                <input
                  aria-label={t('uiScale')}
                  type="range"
                  min="0.8"
                  max="1.5"
                  step="0.1"
                  value={state.uiScale}
                  onInput={(event) =>
                    state.setPreferences({ uiScale: Number(event.currentTarget.value) })
                  }
                />
              </label>
            </>
          )}
          {tab === 'diagnostics' && (
            <div className="stack">
              <p className="muted">{t('diagnosticsDesc')}</p>
              <p role="status">
                <StatusIndicator tone={state.connection === 'offline' ? 'danger' : 'teal'}>
                  {t(state.connection)}
                </StatusIndicator>
              </p>
              {state.connection === 'offline' ? (
                <ErrorState
                  title={t('server')}
                  description={t('offline')}
                  retryLabel={t('retry')}
                  onRetry={onCheck}
                />
              ) : (
                <GameButton onClick={onCheck} disabled={state.connection === 'checking'}>
                  {t('check')}
                </GameButton>
              )}
            </div>
          )}
          <div className="settings-save" role="status">
            {state.storageFailed ? t('storageFailed') : t('settingsSaved')}
          </div>
          <GameButton variant="ghost" onClick={onReset}>
            {t('reset')}
          </GameButton>
        </GamePanel>
        <GamePanel title={t('controls')}>
          <p className="muted">{t('controlsDesc')}</p>
          <p className="control-note">{t('controlsNote')}</p>
          <div className="controller-diagram" aria-hidden="true">
            <span>✛</span>
            <span>← →</span>
            <span className="controller-key">A</span>
            <span className="controller-key">B</span>
          </div>
        </GamePanel>
      </div>
    </>
  );
}
