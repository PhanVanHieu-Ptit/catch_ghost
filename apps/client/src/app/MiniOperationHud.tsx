import { mini2dConfig } from '@da-hanh/content';
import type { MiniStoryChapter, MiniView } from '@da-hanh/shared';
import { useStoryCopy } from './MiniStoryPanels';

export function MiniOperationHud({ chapter, view }: { chapter: MiniStoryChapter; view: MiniView }) {
  const { text, t } = useStoryCopy();
  const escape = view.operation?.phase === 'escape';
  const cargo =
    view.bag.length >= mini2dConfig.slots && view.bag.some((i) => i.kind === chapter.requiredRelic);
  const target = escape ? mini2dConfig.map.exit : chapter.operation.position;
  const dx = target.x - view.position.x,
    dy = target.y - view.position.y;
  const bearing = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  return (
    <section
      className={`mini-objective mini-operation ${escape ? 'is-escape' : ''}`}
      data-testid="mini2d-operation"
      data-phase={view.operation?.phase ?? 'search'}
      aria-label={text(chapter.operation.title)}
    >
      <div className="mini-operation-heading">
        <strong>{t(escape ? 'missionEscape' : cargo ? 'missionLink' : 'missionCollect')}</strong>
        <span data-testid="mini2d-count">
          {view.bag.length}/{mini2dConfig.slots}
        </span>
      </div>
      <p>{escape ? text(chapter.operation.response) : text(chapter.operation.objective)}</p>
      <small data-testid="mini2d-required">
        {t('evidenceTarget', { relic: t(chapter.requiredRelic) })}{' '}
        {view.bag.some((i) => i.kind === chapter.requiredRelic) ? '✓' : '◇'}
      </small>
      <div className="mini-operation-bearing">
        <span aria-hidden="true" style={{ transform: `rotate(${bearing}deg)` }}>
          ↑
        </span>
        <small>
          {t('missionRoute', {
            target: escape ? t('exitTarget') : text(chapter.operation.title),
            distance: Math.round(Math.hypot(dx, dy) / 40),
          })}
        </small>
      </div>
      {view.operation?.phase === 'linking' ? (
        <progress aria-label={t('linking')} max={1} value={view.operation.progress} />
      ) : escape ? (
        <strong
          className="mini-escape-clock"
          role="timer"
          aria-label={t('missionClock')}
          data-testid="mini2d-escape-timer"
        >
          {t('missionClock')} · {Math.ceil(view.operation?.remaining ?? 0)}s
        </strong>
      ) : (
        <small className="mini-operation-risk">
          {cargo
            ? t('missionHold', { seconds: chapter.operation.seconds })
            : t('missionRisk', { seconds: chapter.operation.escapeSeconds })}
        </small>
      )}
    </section>
  );
}
