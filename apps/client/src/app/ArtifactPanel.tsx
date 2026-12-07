import type { ArtifactSession } from '../runtime/ArtifactSession';
import { artifactRegistry } from '../runtime/ArtifactSession';
import { useUiStore } from '../ui/store';
import { translate } from '../i18n';
import { GameButton } from '@da-hanh/ui';
import { AnomalyHud } from './AnomalyHud';

/** Parent's existing 4Hz snapshot drives this panel; no frame-level React state. */
export function ArtifactPanel({ session, paused }: { session: ArtifactSession; paused: boolean }) {
  const locale = useUiStore((s) => s.locale),
    t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  const a = session.instance,
    d = session.definition;
  const open = session.extraction.state === 'open';
  return (
    <aside className="artifact-runtime" aria-label={t('artifactCargo')}>
      <AnomalyHud snapshot={session.anomalyDirector.snapshot()} />
      <strong>{artifactRegistry.text(d.name, locale)}</strong>
      <p>
        {t('artifactWeight')}: {a.weight.toFixed(2)} kg · {t('cargoDurability')}:{' '}
        {Math.round(a.durability)}
      </p>
      {open && (
        <div className="dh-actions">
          {a.custody === 'world' && (
            <GameButton
              disabled={paused || !session.canPickup}
              onClick={() => session.queue('pickup')}
            >
              {t('artifactPickup')}
            </GameButton>
          )}
          {a.custody !== 'escrow' && (
            <GameButton
              disabled={paused || !session.boarded || a.custody !== 'carried'}
              onClick={() => session.queue('deposit')}
            >
              {t('artifactDeposit')}
            </GameButton>
          )}
          {a.custody === 'escrow' && (
            <GameButton
              disabled={paused || !session.boarded}
              onClick={() => session.queue('withdraw')}
            >
              {t('artifactWithdraw')}
            </GameButton>
          )}
          <GameButton
            disabled={
              paused ||
              !session.boarded ||
              session.extraction.countdown !== null ||
              !session.extraction.quotaMet
            }
            onClick={() => session.queue('launch')}
          >
            {t('artifactLaunchCargo')}
          </GameButton>
          {!session.extraction.quotaMet && (
            <GameButton
              disabled={paused || !session.boarded || session.extraction.countdown !== null}
              onClick={() => session.queue('launch', true)}
            >
              {t('artifactEarly')}
            </GameButton>
          )}
          {session.extraction.countdown !== null && (
            <GameButton
              disabled={paused || !session.boarded}
              onClick={() => session.queue('cancel')}
            >
              {t('artifactCancel')}
            </GameButton>
          )}
        </div>
      )}
      {session.actionRejected && <p role="status">{t('reasonblocked')}</p>}
      <p>
        {t('artifactAnomaly')}: {session.anomaly.toFixed(1)} · {t('artifactQuota')}:{' '}
        {artifactRegistry.catalog.tuning.extraction.quota}
      </p>
      {a.custody === 'escrow' && <p role="status">{t('artifactEscrow')}</p>}
      {session.extraction.countdown !== null && (
        <p role="status">
          {t('artifactCountdown')}: {session.extraction.countdown.toFixed(1)} s
        </p>
      )}
      {session.caption && <p role="status">{artifactRegistry.text(session.caption, locale)}</p>}
      {session.behaviors.effects().some((e) => e.behavior.type === 'attractSpirit') && (
        <p>{t('artifactStimulus')}</p>
      )}
      {session.behaviors.effects().some((e) => e.behavior.type === 'interference') && (
        <p>{t('artifactInterference')}</p>
      )}
      {session.extraction.committed && (
        <p data-testid="artifact-manifest">
          {t('artifactExtracted')}: {session.extraction.committed.items.length} ·{' '}
          {t('artifactValue')}: {session.extraction.committed.totalValue}
        </p>
      )}
      {session.extraction.state === 'lost' && <p role="status">{t('artifactLost')}</p>}
      {session.saveFailed && <p role="alert">{t('artifactSaveFailed')}</p>}
      <p>{artifactRegistry.text(d.description, locale)}</p>
      <p>{t('artifactHelp')}</p>
    </aside>
  );
}
