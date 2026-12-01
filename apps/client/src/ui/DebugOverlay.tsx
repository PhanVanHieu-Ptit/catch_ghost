import { translate } from '@/i18n';
import type { Locale } from '@da-hanh/shared';
interface Metrics {
  fixedStepHz: number;
  fps: number;
  frameMs: number;
  drawCalls: number;
  entityCount: number;
  colliderCount: number;
  droppedSeconds: number;
  x: number;
  y: number;
  z: number;
}
export function DebugOverlay({ metrics, locale }: { metrics: Metrics; locale: Locale }) {
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  return (
    <aside className="engine-debug" aria-label={t('engineDebug')}>
      <strong>
        {t('engineDebug')} · {metrics.fixedStepHz} Hz
      </strong>
      <dl>
        <dt>FPS</dt>
        <dd data-testid="engine-fps">{metrics.fps.toFixed(0)}</dd>
        <dt>{t('engineFrame')}</dt>
        <dd>{metrics.frameMs.toFixed(1)} ms</dd>
        <dt>{t('engineCalls')}</dt>
        <dd data-testid="engine-calls">{metrics.drawCalls}</dd>
        <dt>{t('engineEntities')}</dt>
        <dd>{metrics.entityCount}</dd>
        <dt>{t('engineColliders')}</dt>
        <dd data-testid="engine-colliders">{metrics.colliderCount}</dd>
        <dt>{t('engineDropped')}</dt>
        <dd>{metrics.droppedSeconds.toFixed(3)} s</dd>
        <dt>XYZ</dt>
        <dd data-testid="engine-position">
          {metrics.x.toFixed(2)}, {metrics.y.toFixed(2)}, {metrics.z.toFixed(2)}
        </dd>
      </dl>
    </aside>
  );
}
