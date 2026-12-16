import { useState } from 'react';
import { useStore } from 'zustand';
import type { Locale, MatchState } from '@da-hanh/shared';
import type { SafetyCommand } from '@da-hanh/protocol';
import type { LobbyConnection } from '@/networking/LobbyConnection';
import { safetyTranslate } from '@/i18n/safety';

type Reason = Extract<SafetyCommand['action'], { type: 'report' }>['reason'];
export function SafetyPanel({
  connection,
  state,
  locale,
}: {
  connection: LobbyConnection;
  state: MatchState;
  locale: Locale;
}) {
  const { safety, safetyStatus, playerId, status } = useStore(connection.store);
  const [reason, setReason] = useState<Reason>('griefing');
  const t = (key: Parameters<typeof safetyTranslate>[1]) => safetyTranslate(locale, key);
  const host = state.hostId === playerId;
  return (
    <section className="multiplayer-card" aria-label={t('title')}>
      <h2>{t('title')}</h2>
      <p>{t('privacy')}</p>
      <fieldset disabled={status !== 'connected'}>
        <label>
          <input
            type="checkbox"
            checked={safety.settings.communication === 'preset'}
            onChange={(e) =>
              connection.safety({
                type: 'settings',
                settings: {
                  ...safety.settings,
                  communication: e.target.checked ? 'preset' : 'off',
                },
              })
            }
          />
          {t('communication')}
        </label>
        <label>
          <input
            type="checkbox"
            checked={safety.settings.discoverable}
            onChange={(e) =>
              connection.safety({
                type: 'settings',
                settings: { ...safety.settings, discoverable: e.target.checked },
              })
            }
          />
          {t('discoverable')}
        </label>
        <p>{t('blockHint')}</p>
        <button onClick={() => connection.safety({ type: 'clearBlocks' })}>
          {t('clearBlocks')}
        </button>
        <p>{t('kickHint')}</p>
        <label>
          {t('reason')}
          <select value={reason} onChange={(e) => setReason(e.target.value as Reason)}>
            {(['harassment', 'cheating', 'griefing', 'inappropriateName'] as const).map((r) => (
              <option key={r} value={r}>
                {t(r)}
              </option>
            ))}
          </select>
        </label>
        <ul>
          {state.players
            .filter((p) => p.id !== playerId)
            .map((p) => (
              <li key={p.id}>
                <strong>{p.name}</strong>
                <label>
                  <input
                    type="checkbox"
                    checked={safety.muted.includes(p.id)}
                    onChange={(e) =>
                      connection.safety({ type: 'mute', targetId: p.id, enabled: e.target.checked })
                    }
                  />
                  {t('mute')} {p.name}
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={safety.blocked.includes(p.id)}
                    onChange={(e) =>
                      connection.safety({
                        type: 'block',
                        targetId: p.id,
                        enabled: e.target.checked,
                      })
                    }
                  />
                  {t('block')} {p.name}
                </label>
                <button
                  onClick={() => connection.safety({ type: 'report', targetId: p.id, reason })}
                >
                  {t('report')} {p.name}
                </button>
                {host && (
                  <button
                    disabled={!['Waiting', 'Preparing'].includes(state.phase)}
                    onClick={() => connection.safety({ type: 'kick', targetId: p.id })}
                  >
                    {t('kick')} {p.name}
                  </button>
                )}
              </li>
            ))}
        </ul>
      </fieldset>
      {safetyStatus && <p role="status">{t(safetyStatus)}</p>}
      {host && (
        <>
          <h3>{t('reports')}</h3>
          <ul>
            {safety.reports.map((r, i) => (
              <li key={i}>
                {state.players.find((p) => p.id === r.targetId)?.name} · {t(r.reason as Reason)}
              </li>
            ))}
          </ul>
        </>
      )}
      <p>{t('retention')}</p>
    </section>
  );
}
