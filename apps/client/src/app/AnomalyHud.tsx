import type { AnomalySnapshot } from '@da-hanh/shared';
import { anomalyTranslate } from '@/i18n/anomaly';
import { useUiStore } from '@/ui/store';
import './anomaly.css';
export function AnomalyHud({ snapshot }: { snapshot: AnomalySnapshot }) {
  const locale = useUiStore((s) => s.locale),
    t = (key: Parameters<typeof anomalyTranslate>[1]) => anomalyTranslate(locale, key);
  // Never display the next band (especially terminal 100) before crossing its threshold.
  const displayedValue = (Math.floor(snapshot.value * 10) / 10).toFixed(1);
  return (
    <section className="anomaly-hud" data-band={snapshot.band} aria-label={t('meter')}>
      <div className="anomaly-meter-title">
        <strong>{t(`band${snapshot.band}`)}</strong>
        <output data-testid="anomaly-value">{displayedValue} / 100</output>
      </div>
      <progress
        aria-label={t('meter')}
        aria-valuetext={`${displayedValue} · ${t(`band${snapshot.band}`)}`}
        max={100}
        value={snapshot.value}
      />
      <p role="status" aria-live="polite" aria-atomic="true" data-testid="anomaly-warning">
        {t(`warning${snapshot.band}`)}
      </p>
      <small>
        {snapshot.trend > 0 ? '↑' : snapshot.trend < 0 ? '↓' : '→'}{' '}
        {t(snapshot.trend > 0 ? 'rising' : snapshot.trend < 0 ? 'falling' : 'steady')}
        {snapshot.reason && ` · ${t('reason')}: ${t(snapshot.reason)}`}
      </small>
      <ul className="anomaly-event-list">
        {snapshot.events.map((e) => (
          <li key={e.id}>
            {t(e.type)} · {t(e.phase)} · {e.target}
          </li>
        ))}
      </ul>
    </section>
  );
}
