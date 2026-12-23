import { parseVisualQuality, qualityLevels } from '../config/visual';
import { useState } from 'react';
import { GameButton, GamePanel } from '@da-hanh/ui';
import { playerStates, type PlayerState } from '@da-hanh/game-core';
import { VisualStage } from '../rendering/VisualStage';
import { useUiStore } from '../ui/store';
import { translate } from '../i18n';
import { visualTranslate } from '../i18n/visuals';
import { palette } from '../config/visual';
import './visuals.css';
export default function VisualWorkshop({ onExit }: { onExit(): void }) {
  const {
    locale,
    quality,
    reducedMotion,
    reducedFlashes,
    cameraShake,
    adaptiveResolution,
    setPreferences,
    setLocale,
  } = useUiStore();
  const [animation, setAnimation] = useState<PlayerState>('Idle'),
    [paused, setPaused] = useState(false),
    [doorOpen, setDoorOpen] = useState(false),
    [effect, setEffect] = useState<'none' | 'capture' | 'anomaly'>('none');
  const [portrait, setPortrait] = useState(false);
  const [spiritState, setSpiritState] = useState('Patrol');
  const t = (key: Parameters<typeof visualTranslate>[1]) => visualTranslate(locale, key);
  const common = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  return (
    <main className="visual-workshop">
      <header>
        <div>
          <p className="dh-eyebrow">{t('eyebrow')}</p>
          <h1>{t('title')}</h1>
          <p>{t('intro')}</p>
        </div>
        <GameButton onClick={onExit}>{common('returnStation')}</GameButton>
      </header>
      <div className="visual-layout">
        <section className="visual-viewport" aria-label={t('launch')}>
          <VisualStage
            animation={animation}
            paused={paused}
            doorOpen={doorOpen}
            effect={effect}
            failureMessage={common('engineLoadError')}
            portrait={portrait}
            spiritState={spiritState}
          />
          <p className="visual-caption">{t('note')}</p>
        </section>
        <GamePanel title={t('launch')}>
          <div className="visual-controls">
            <label>
              {t('reviewView')}
              <select
                aria-label={t('reviewView')}
                value={portrait ? 'spirit' : 'room'}
                onChange={(e) => setPortrait(e.target.value === 'spirit')}
              >
                <option value="room">{t('roomView')}</option>
                <option value="spirit">{t('spiritView')}</option>
              </select>
            </label>
            {portrait && (
              <label>
                {t('spiritPose')}
                <select
                  aria-label={t('spiritPose')}
                  value={spiritState}
                  onChange={(e) => setSpiritState(e.target.value)}
                >
                  {(['Patrol', 'Chase', 'Weakened', 'Captured'] as const).map((state) => (
                    <option key={state} value={state}>
                      {t(`spirit${state}`)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              {common('language')}
              <select
                aria-label={common('language')}
                value={locale}
                onChange={(e) => setLocale(e.target.value === 'en' ? 'en' : 'vi')}
              >
                <option value="vi">Tiếng Việt</option>
                <option value="en">English</option>
              </select>
            </label>
            <label>
              {common('visualQuality')}
              <select
                aria-label={common('visualQuality')}
                value={quality}
                onChange={(e) =>
                  setPreferences({
                    quality: parseVisualQuality(e.target.value),
                  })
                }
              >
                {qualityLevels.map((q) => (
                  <option value={q} key={q}>
                    {common(`visual${q}`)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('animation')}
              <select
                aria-label={t('animation')}
                disabled={portrait}
                value={animation}
                onChange={(e) => setAnimation(e.target.value as PlayerState)}
              >
                {playerStates.map((state) => (
                  <option key={state} value={state}>
                    {t(state)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('effect')}
              <select
                aria-label={t('effect')}
                disabled={portrait}
                value={effect}
                onChange={(e) => setEffect(e.target.value as typeof effect)}
              >
                {(['none', 'capture', 'anomaly'] as const).map((e) => (
                  <option key={e} value={e}>
                    {t(e)}
                  </option>
                ))}
              </select>
            </label>
            <label className="visual-toggle">
              <input
                type="checkbox"
                disabled={portrait}
                checked={doorOpen}
                onChange={(e) => setDoorOpen(e.target.checked)}
              />
              {t('door')}
            </label>
            {(
              ['reducedMotion', 'reducedFlashes', 'cameraShake', 'adaptiveResolution'] as const
            ).map((key) => (
              <label className="visual-toggle" key={key}>
                <input
                  type="checkbox"
                  checked={{ reducedMotion, reducedFlashes, cameraShake, adaptiveResolution }[key]}
                  onChange={(e) => setPreferences({ [key]: e.target.checked })}
                />
                {common(key)}
              </label>
            ))}
            <GameButton onClick={() => setPaused((v) => !v)}>
              {t(paused ? 'resume' : 'pause')}
            </GameButton>
            <div className="visual-palette" aria-label={t('palette')}>
              {Object.values(palette).map((color) => (
                <span key={color} style={{ background: color }} title={color} />
              ))}
            </div>
            <p className="muted">{t('matte')}</p>
            <p className="muted">{t('assets')}</p>
          </div>
        </GamePanel>
      </div>
      <p className="visual-scope">
        {t('scope')}{' '}
        <a href={`${import.meta.env.BASE_URL}assets/credits.txt`} target="_blank" rel="noreferrer">
          {t('credits')}
        </a>
      </p>
    </main>
  );
}
