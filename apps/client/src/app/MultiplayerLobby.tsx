import { SessionSettings } from './SessionSettings';
import { ConfirmDialog } from '@da-hanh/ui';
import { experienceTranslate } from '@/i18n/experience';
import { useEffect, useState } from 'react';
import { createStore } from 'zustand/vanilla';
import { useStore } from 'zustand';
import {
  characterCatalog,
  inventoryCatalog,
  missionCatalog,
  multiplayerTuning,
} from '@da-hanh/content';
import type { CharacterRoleId, MatchState } from '@da-hanh/shared';
import { LobbyConnection } from '@/networking/LobbyConnection';
import { useUiStore } from '@/ui/store';
import { multiplayerTranslate, type MultiplayerCopyKey } from '@/i18n/multiplayer';
import { MissionSessionView } from './MissionOperations';
import { MultiplayerWorld } from './MultiplayerWorld';
import './multiplayer.css';
import { SafetyPanel } from './SafetyPanel';

export default function MultiplayerLobby({
  serverUrl,
  onExit,
}: {
  serverUrl: string;
  onExit(): void;
}) {
  const [holder] = useState(() =>
    createStore<{ connection: LobbyConnection | null }>(() => ({ connection: null })),
  );
  const connection = useStore(holder, (s) => s.connection);
  useEffect(() => {
    const current = new LobbyConnection(serverUrl);
    holder.setState({ connection: current });
    queueMicrotask(() => {
      void current.resume();
      void current.refresh();
    });
    const timer = setInterval(() => {
      if (!current.store.getState().snapshot) void current.refresh();
    }, 5000);
    return () => {
      clearInterval(timer);
      current.dispose();
    };
  }, [holder, serverUrl]);
  return connection && <LobbySession connection={connection} onExit={onExit} />;
}
function LobbySession({ connection, onExit }: { connection: LobbyConnection; onExit(): void }) {
  const locale = useUiStore((s) => s.locale),
    setLocale = useUiStore((s) => s.setLocale);
  const t = (key: MultiplayerCopyKey) => multiplayerTranslate(locale, key);
  const v = useStore(connection.store),
    s = v.snapshot;
  const [pendingLeave, setPendingLeave] = useState<(() => void) | null>(null);
  const ux = (k: Parameters<typeof experienceTranslate>[1]) => experienceTranslate(locale, k);
  const requestLeave = (action: () => void) => {
    if (s && !['Results', 'Closed'].includes(s.phase)) setPendingLeave(() => action);
    else action();
  };
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'private'>('private');
  const [capacity, setCapacity] = useState(4);
  const [copied, setCopied] = useState(false);
  const me = s?.players.find((p) => p.id === v.playerId);
  const host = s?.hostId === v.playerId;
  const editable = !!s && ['Waiting', 'Preparing'].includes(s.phase);
  const disabled = v.pending || v.status !== 'connected';
  const busy = ['connecting', 'reconnecting'].includes(v.status);
  const errors: Record<string, MultiplayerCopyKey> = {
    host: 'hostError',
    equipment: 'equipmentError',
  };
  const knownErrors = ['connection', 'expired', 'timeout', 'invalid', 'stale', 'phase', 'notReady'];
  return (
    <main className="multiplayer-shell">
      <header className="multiplayer-header">
        <div>
          <p>TRẠM 13 / NIGHTSHIFT</p>
          <h1>{t('title')}</h1>
          <SessionSettings />
        </div>
        <label>
          {locale === 'vi' ? 'Ngôn ngữ' : 'Language'}
          <select value={locale} onChange={(e) => setLocale(e.target.value as 'vi' | 'en')}>
            <option value="vi">Tiếng Việt</option>
            <option value="en">English</option>
          </select>
        </label>
        <button
          onClick={() =>
            requestLeave(() => {
              connection.leave();
              onExit();
            })
          }
        >
          {t('back')}
        </button>
      </header>
      {pendingLeave && (
        <ConfirmDialog
          open
          title={ux('leave')}
          description={ux('leaveHint')}
          confirmLabel={ux('confirm')}
          cancelLabel={ux('cancel')}
          onConfirm={() => {
            pendingLeave();
            setPendingLeave(null);
          }}
          onClose={() => setPendingLeave(null)}
        />
      )}
      <p className="multiplayer-scope">{t('scope')}</p>
      <p role="status" data-testid="connection-status">
        ● {t(v.status)}
        {v.status === 'reconnecting' && ` · ${t('reconnectHint')}`}
      </p>
      {v.error && (
        <p role="alert">
          {t(
            errors[v.error] ??
              (knownErrors.includes(v.error) ? (v.error as MultiplayerCopyKey) : 'actionError'),
          )}
        </p>
      )}
      {!s && (
        <>
          <section className="multiplayer-card">
            <label>
              {t('name')}
              <input
                maxLength={24}
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="nickname"
              />
            </label>
            <div className="multiplayer-grid">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void connection.connect(name, { visibility, capacity });
                }}
              >
                <h2>{t('create')}</h2>
                <label>
                  {t('visibility')}
                  <select
                    value={visibility}
                    onChange={(e) => setVisibility(e.target.value as typeof visibility)}
                  >
                    <option value="private">{t('private')}</option>
                    <option value="public">{t('public')}</option>
                  </select>
                </label>
                <label>
                  {t('capacity')}
                  <select value={capacity} onChange={(e) => setCapacity(Number(e.target.value))}>
                    {[1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
                <button disabled={busy || !name.trim()} type="submit">
                  {t('create')}
                </button>
              </form>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void connection.connect(name, { code });
                }}
              >
                <h2>{t('join')}</h2>
                <label>
                  {t('code')}
                  <input
                    maxLength={8}
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    autoCapitalize="characters"
                    spellCheck={false}
                  />
                </label>
                <button disabled={busy || !name.trim() || code.length !== 8} type="submit">
                  {t('join')}
                </button>
              </form>
            </div>
          </section>
          <section className="multiplayer-card" aria-label={t('list')}>
            <h2>{t('list')}</h2>
            <button
              disabled={busy}
              onClick={() => {
                void connection.refresh();
              }}
            >
              {t('refresh')}
            </button>
            {v.rooms.length === 0 && <p>{t('empty')}</p>}
            <ul className="multiplayer-rooms">
              {v.rooms.map((room) => (
                <li key={room.id}>
                  <strong>{room.host}</strong>
                  <span>
                    {room.players}/{room.capacity} ·{' '}
                    {missionCatalog.missions.find((m) => m.id === room.definitionId)?.name[locale]}
                  </span>
                  <button
                    disabled={busy || !name.trim()}
                    onClick={() => {
                      void connection.connect(name, { roomId: room.id });
                    }}
                  >
                    {t('join')}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
      {s && (
        <>
          <section className="multiplayer-card">
            <div className="multiplayer-header">
              <h2>{t(s.phase)}</h2>
              <p>
                {t('code')}:{' '}
                <strong data-testid="invite-code" className="multiplayer-code">
                  {s.code}
                </strong>
              </p>
              <button
                onClick={() => {
                  void navigator.clipboard.writeText(s.code).then(
                    () => setCopied(true),
                    () => setCopied(false),
                  );
                }}
              >
                {t('copy')}
              </button>
            </div>
            {copied && <p role="status">{t('copied')}</p>}
            {s.startIn !== null && (
              <p role="status">
                {t('countdown')}: {Math.ceil(s.startIn)} s
              </p>
            )}
            <h3>
              {t('roster')} · {s.players.length}/{s.capacity}
            </h3>
            <ul className="multiplayer-roster">
              {s.players.map((p) => (
                <li key={p.id}>
                  <strong>
                    {p.name}
                    {p.id === s.hostId && ` · ${t('host')}`}
                  </strong>
                  <span>
                    {
                      characterCatalog.strings[locale][
                        characterCatalog.roles.find((r) => r.id === p.character)!.name
                      ]
                    }
                  </span>
                  <span>
                    {t(p.connected ? 'connected' : 'disconnected')} ·{' '}
                    {t(p.ready ? 'readyYes' : 'readyNo')}
                  </span>
                </li>
              ))}
            </ul>
            {editable && me && (
              <fieldset disabled={disabled}>
                <div className="multiplayer-grid">
                  <label>
                    {t('character')}
                    <select
                      value={me.character}
                      onChange={(e) =>
                        connection.lobby({
                          type: 'character',
                          character: e.target.value as CharacterRoleId,
                        })
                      }
                    >
                      {characterCatalog.roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {characterCatalog.strings[locale][r.name]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t('mission')}
                    <select
                      disabled={!host}
                      value={s.definitionId}
                      onChange={(e) =>
                        connection.lobby({
                          type: 'configure',
                          definitionId: e.target.value,
                          difficulty: s.difficulty,
                        })
                      }
                    >
                      {missionCatalog.missions.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name[locale]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t('difficulty')}
                    <select
                      disabled={!host}
                      value={s.difficulty}
                      onChange={(e) =>
                        connection.lobby({
                          type: 'configure',
                          definitionId: s.definitionId,
                          difficulty: e.target.value as MatchState['difficulty'],
                        })
                      }
                    >
                      {(['guided', 'standard', 'unstable'] as const).map((d) => (
                        <option key={d} value={d}>
                          {t(d)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t('visibility')}
                    <select
                      disabled={!host}
                      value={s.visibility}
                      onChange={(e) =>
                        connection.lobby({
                          type: 'visibility',
                          visibility: e.target.value as typeof visibility,
                        })
                      }
                    >
                      <option value="private">{t('private')}</option>
                      <option value="public">{t('public')}</option>
                    </select>
                  </label>
                </div>
                <h3>
                  {t('equipment')} · {me.equipment.length}/{multiplayerTuning.maxEquipment}
                </h3>
                <div className="multiplayer-equipment">
                  {inventoryCatalog.items
                    .filter((i) => multiplayerTuning.defaultEquipment.includes(i.id))
                    .map((item) => (
                      <label key={item.id}>
                        <input
                          type="checkbox"
                          checked={me.equipment.includes(item.id)}
                          disabled={multiplayerTuning.requiredEquipment.includes(item.id)}
                          onChange={(e) =>
                            connection.lobby({
                              type: 'equipment',
                              equipment: e.target.checked
                                ? [...me.equipment, item.id]
                                : me.equipment.filter((id) => id !== item.id),
                            })
                          }
                        />
                        {item.name[locale]}
                        {multiplayerTuning.requiredEquipment.includes(item.id) &&
                          ` · ${t('required')}`}
                      </label>
                    ))}
                </div>
                <div className="multiplayer-actions">
                  {host && s.phase === 'Waiting' && (
                    <button onClick={() => connection.lobby({ type: 'prepare' })}>
                      {t('prepare')}
                    </button>
                  )}
                  {s.phase === 'Preparing' && (
                    <button
                      aria-pressed={me.ready}
                      onClick={() => connection.lobby({ type: 'ready', ready: !me.ready })}
                    >
                      {t(me.ready ? 'unready' : 'ready')}
                    </button>
                  )}
                  {host && s.phase === 'Preparing' && (
                    <button
                      disabled={
                        s.startIn !== null || !s.players.every((p) => p.connected && p.ready)
                      }
                      onClick={() => connection.lobby({ type: 'start' })}
                    >
                      {t('start')}
                    </button>
                  )}
                </div>
              </fieldset>
            )}
            <div className="multiplayer-actions">
              <button
                onClick={() =>
                  requestLeave(() => {
                    connection.leave();
                    void connection.refresh();
                  })
                }
              >
                {t('leave')}
              </button>
              {host && s.phase === 'Results' && (
                <button disabled={disabled} onClick={() => connection.lobby({ type: 'close' })}>
                  {t('close')}
                </button>
              )}
            </div>
          </section>
          <SafetyPanel connection={connection} state={s} locale={locale} />
          {s.world && <MultiplayerWorld connection={connection} state={s} locale={locale} />}
          {s.mission && (
            <div className="mission-shell">
              <MissionSessionView
                serverManaged
                locale={locale}
                send={(action) => connection.match(action)}
                view={{
                  snapshot: s.mission,
                  actorId: v.playerId,
                  roomId: s.id,
                  status: v.status === 'connected' ? 'active' : 'disconnected',
                  pending: v.pending,
                  error: null,
                }}
              />
            </div>
          )}
        </>
      )}
    </main>
  );
}
