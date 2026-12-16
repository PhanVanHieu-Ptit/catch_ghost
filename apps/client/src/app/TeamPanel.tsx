import { useState } from 'react';
import { useStore } from 'zustand';
import { characterCatalog, missionCatalog } from '@da-hanh/content';
import {
  teamPings,
  quickMessages,
  teamEmotes,
  type Locale,
  type MatchState,
} from '@da-hanh/shared';
import type { LobbyConnection } from '@/networking/LobbyConnection';
import { cooperativeTranslate } from '@/i18n/cooperation';

export function TeamPanel({
  connection,
  state,
  locale,
  receive,
  setReceive,
  muted,
  setMuted,
}: {
  connection: LobbyConnection;
  state: MatchState;
  locale: Locale;
  receive: boolean;
  setReceive(value: boolean): void;
  muted: readonly string[];
  setMuted(value: readonly string[]): void;
}) {
  const error = useStore(connection.store, (s) => s.teamError);
  const [selected, setSelected] = useState('');
  const s = state.mission,
    team = state.cooperation,
    id = connection.network.playerId;
  const t = (key: Parameters<typeof cooperativeTranslate>[1]) => cooperativeTranslate(locale, key);
  if (!s || !team) return null;
  const me = s.actors.find((a) => a.id === id),
    member = team.members[id];
  if (!me || !member) return null;
  const live = !s.manifest && ['Playing', 'Extracting'].includes(state.phase);
  const canSignal = receive && live && me.connected && ['Active', 'Downed'].includes(me.status);
  const active = live && me.connected && me.status === 'Active';
  const targets = s.actors.filter(
    (a) => a.connected && a.status === 'Active' && (a.id !== id || member.role === 'scout'),
  );
  const target = targets.some((a) => a.id === selected) ? selected : (targets[0]?.id ?? '');
  const name = (actorId: string) => state.players.find((p) => p.id === actorId)?.name ?? actorId;
  const node = (nodeId: string) =>
    missionCatalog.nodes.find((n) => n.id === nodeId)?.name[locale] ?? nodeId;
  const signals = team.signals.filter((p) => receive && !muted.includes(p.actorId));
  return (
    <section className="team-panel" aria-label={t('title')}>
      <h2>{t('title')}</h2>
      <p>{t('shortcuts')}</p>
      <ul className="team-status" data-testid="team-status">
        {s.actors.map((a) => (
          <li key={a.id}>
            <strong>{name(a.id)}</strong> ·{' '}
            {characterCatalog.strings[locale][`role.${team.members[a.id]?.role ?? 'scout'}`]} ·{' '}
            {t(a.status)} · {t(a.connected ? 'connected' : 'disconnected')}
            {team.members[a.id]?.afk && ` · ${t('afk')}`}
            <br />
            {node(a.nodeId)} · {t('battery')}: {Math.floor(a.battery)} · {t('tokens')}: {a.tokens} ·{' '}
            {t('cargo')}: {s.cargo.filter((c) => c.owner === a.id || c.partnerId === a.id).length}
            {a.id !== id && (
              <label>
                <input
                  type="checkbox"
                  checked={muted.includes(a.id)}
                  onChange={(e) =>
                    setMuted(e.target.checked ? [...muted, a.id] : muted.filter((p) => p !== a.id))
                  }
                />
                {t('mute')} {name(a.id)}
              </label>
            )}
          </li>
        ))}
      </ul>
      <label>
        <input type="checkbox" checked={receive} onChange={(e) => setReceive(e.target.checked)} />
        {t('receive')}
      </label>
      <fieldset disabled={!canSignal}>
        <legend>{t('pings')}</legend>
        <div className="multiplayer-actions">
          {teamPings.map((kind) => (
            <button key={kind} onClick={() => connection.team({ type: 'ping', kind })}>
              {t(kind)}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset disabled={!canSignal}>
        <legend>{t('chat')}</legend>
        <div className="multiplayer-actions">
          {quickMessages.map((message) => (
            <button key={message} onClick={() => connection.team({ type: 'chat', message })}>
              {t(message)}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset disabled={!active || !receive}>
        <legend>{t('emotes')}</legend>
        <div className="multiplayer-actions">
          {teamEmotes.map((emote) => (
            <button key={emote} onClick={() => connection.team({ type: 'emote', emote })}>
              {t(emote)}
            </button>
          ))}
        </div>
      </fieldset>
      <ul
        className="team-feed"
        aria-live="polite"
        aria-relevant="additions"
        data-testid="team-feed"
      >
        {signals.map((p) => (
          <li key={p.id}>
            {name(p.actorId)} · {t(p.key as Parameters<typeof t>[0])} · {node(p.nodeId)}
          </li>
        ))}
      </ul>
      {error && (
        <p role="status">
          {t('error')}: {t(error)}
        </p>
      )}
      <h3>{t('objectives')}</h3>
      <ul>
        {s.objectives.map((o) => (
          <li key={o.id}>
            {o.label[locale]}: {o.current}/{o.target}
          </li>
        ))}
      </ul>
      <div className="multiplayer-actions">
        {s.cargo
          .filter((c) => c.custody === 'carried')
          .map((c) => (
            <div key={c.id}>
              {c.id} · {name(c.owner!)} {c.partnerId && ` + ${name(c.partnerId)} · ${t('pair')}`}
              {c.owner === id && !c.partnerId && c.kind === 'artifact' && (
                <button
                  disabled={!active}
                  onClick={() => connection.match({ type: 'carryOffer', itemId: c.id })}
                >
                  {t(c.carryOffered ? 'cancelOffer' : 'offer')}
                </button>
              )}
              {c.owner === id || c.partnerId === id ? (
                <button
                  disabled={!active}
                  onClick={() => connection.match({ type: 'drop', itemId: c.id })}
                >
                  {t('drop')}
                </button>
              ) : (
                c.kind === 'artifact' &&
                c.carryOffered &&
                !c.partnerId &&
                c.nodeId === me.nodeId && (
                  <button
                    disabled={!active}
                    onClick={() => connection.match({ type: 'carryJoin', itemId: c.id })}
                  >
                    {t('join')}
                  </button>
                )
              )}
            </div>
          ))}
      </div>
      <p>{t(member.role)}</p>
      <label>
        {t('target')}
        <select
          value={target}
          disabled={!active || !targets.length}
          onChange={(e) => setSelected(e.target.value)}
        >
          {targets.map((a) => (
            <option key={a.id} value={a.id}>
              {name(a.id)}
            </option>
          ))}
        </select>
      </label>
      <button
        disabled={!active || !target || member.abilityReadyAt > s.time}
        onClick={() => connection.team({ type: 'ability', targetId: target })}
      >
        {t('ability')}
      </button>
      {member.abilityReadyAt > s.time && (
        <span>
          {' '}
          {t('cooldown')}: {Math.ceil(member.abilityReadyAt - s.time)}s
        </span>
      )}
      {s.actors
        .filter((a) => a.character?.trail.length)
        .map((a) => (
          <p key={a.id}>
            {t('route')} · {name(a.id)}: {a.character!.trail.map(node).join(' → ')}
          </p>
        ))}
      {s.capture.primary === id && !s.capture.result && (
        <button disabled={!active} onClick={() => connection.team({ type: 'captureSolo' })}>
          {t('solo')}
        </button>
      )}
      {['Lost', 'Abandoned', 'Extracted', 'LeftBehind'].includes(me.status) && (
        <label>
          {t('spectator')}
          <select
            value={member.spectating ?? ''}
            onChange={(e) =>
              connection.team({ type: 'spectate', targetId: e.target.value || null })
            }
          >
            {!member.spectating && <option value="">{t('nobody')}</option>}
            {s.actors
              .filter((a) => a.id !== id && a.connected && a.status === 'Active')
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {name(a.id)}
                </option>
              ))}
          </select>
        </label>
      )}
      <div aria-live="polite">
        {team.surprises
          .filter((p) => p.nodeId === state.world?.players[member.spectating ?? id]?.nodeId)
          .map((p) => (
            <p key={p.id}>{t(p.kind)}</p>
          ))}
      </div>
    </section>
  );
}
