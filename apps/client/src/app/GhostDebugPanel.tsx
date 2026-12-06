import type { GhostCatalog, GhostEvent, GhostInstance, Locale } from '@da-hanh/shared';
import { translate } from '@/i18n';
/** Read-only presentation; caller passes coarse, detached simulation snapshots. */
export function GhostDebugPanel({
  ghost,
  events,
  catalog,
  locale,
}: {
  ghost: GhostInstance;
  events: readonly GhostEvent[];
  catalog: GhostCatalog;
  locale: Locale;
}) {
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key),
    target = ghost.perception.target;
  return (
    <aside className="ghost-diagnostics" aria-label={t('ghostDebug')}>
      <h2>{t('ghostDebug')}</h2>
      <dl>
        <dt>{t('ghostState')}</dt>
        <dd data-testid="ghost-state">
          {t(`ghostState${ghost.state}`)} <code>{ghost.state}</code>
        </dd>
        <dt>{t('ghostReason')}</dt>
        <dd>
          <code>{ghost.reason}</code>
        </dd>
        <dt>{t('ghostTarget')}</dt>
        <dd>
          {target
            ? `${target.id} · ${target.senses.map((s) => t(`ghostSense${s}`)).join(', ')}`
            : t('ghostNoTarget')}
        </dd>
        <dt>{t('ghostMemory')}</dt>
        <dd>
          {target
            ? `${target.position.x.toFixed(1)}, ${target.position.z.toFixed(1)} · ${target.at.toFixed(1)}s`
            : '—'}
        </dd>
        <dt>{t('ghostPath')}</dt>
        <dd>{ghost.path.map((p) => `${p.x.toFixed(1)},${p.z.toFixed(1)}`).join(' → ') || '—'}</dd>
        <dt>AI Hz / ticks</dt>
        <dd>
          {(1 / ghost.updateInterval).toFixed(1)} / {ghost.thinkCount}
        </dd>
      </dl>
      <details>
        <summary>
          {t('ghostEvents')} ({events.length})
        </summary>
        <ol>
          {events
            .slice(-16)
            .reverse()
            .map((e) => (
              <li key={e.id}>
                <code>
                  {e.at.toFixed(2)} {e.type} / {e.state} / {e.reason}
                </code>
                <p>{catalog.strings[locale][e.cue]}</p>
              </li>
            ))}
        </ol>
      </details>
    </aside>
  );
}
