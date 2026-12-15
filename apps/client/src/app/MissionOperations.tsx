import { evidenceText } from '@/i18n/evidence';
import { SessionSettings } from './SessionSettings';
import { ConfirmDialog } from '@da-hanh/ui';
import { experienceTranslate } from '@/i18n/experience';
import { useSceneAudio } from '../audio/useSceneAudio';
import { gameModeHazardSeconds } from '@da-hanh/game-core';
import { baseTranslate } from '@/i18n/base';
import { CharacterPanel, characterErrorCopy } from './CharacterScreen';
import { characterCatalog } from '@da-hanh/content';
import { characterTranslate } from '@/i18n/characters';
import { useEffect, useState } from 'react';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';
import { ghostCatalog, missionCatalog } from '@da-hanh/content';
import type {
  CaptureAction,
  CaptureSnapshot,
  Locale,
  MissionCatalog,
  MissionAction,
  MissionSnapshot,
} from '@da-hanh/shared';
import { MissionController, type MissionView } from '@/runtime/MissionController';
import { missionTranslate, type MissionCopyKey } from '@/i18n/missions';
import { captureTranslate, type CaptureCopyKey } from '@/i18n/capture';
import { useUiStore } from '@/ui/store';
import './missions.css';

export function CaptureConsole({
  snapshot: s,
  locale,
  send,
  disabled,
}: {
  snapshot: CaptureSnapshot;
  locale: Locale;
  send(a: CaptureAction): void;
  disabled: boolean;
}) {
  const t = (k: CaptureCopyKey) => captureTranslate(locale, k);
  const [species, setSpecies] = useState(ghostCatalog.ghosts[0]!.id);
  const [frequency, setFrequency] = useState(0.5),
    [phase, setPhase] = useState(0);
  const p = s.progress;
  const stageButtons: Partial<
    Record<
      CaptureSnapshot['progress']['stage'],
      { action: 'detect' | 'scan' | 'stabilize' | 'start' | 'seal'; label: CaptureCopyKey }
    >
  > = {
    detect: { action: 'detect', label: 'activate' },
    scan: { action: 'scan', label: 'beginScan' },
    stabilize: { action: 'stabilize', label: 'anchor' },
    tune: { action: 'start', label: 'start' },
    seal: { action: 'seal', label: 'closeBox' },
  };
  const stageButton = stageButtons[p.stage];
  return (
    <section className="mission-card" aria-label={t('title')}>
      <h2>{t('title')}</h2>
      <p>
        {t(p.challenge ?? p.stage)} · {p.coherence}%
      </p>
      <p role="status">{t(s.feedback)}</p>
      <fieldset disabled={disabled || p.stage === 'ended'}>
        {stageButton && (
          <button onClick={() => send({ type: stageButton.action })}>{t(stageButton.label)}</button>
        )}
        {p.stage === 'identify' && (
          <>
            <label>
              {t('species')}
              <select value={species} onChange={(e) => setSpecies(e.target.value)}>
                {ghostCatalog.ghosts.map((g) => (
                  <option key={g.id} value={g.id}>
                    {ghostCatalog.strings[locale][g.name]}
                  </option>
                ))}
              </select>
            </label>
            <button onClick={() => send({ type: 'identify', speciesId: species })}>
              {t('confirm')}
            </button>
          </>
        )}
        {s.evidence.length > 0 && (
          <ul>
            {s.evidence.map((e) => (
              <li key={e.code}>{evidenceText(locale, e.type, e.code)}</li>
            ))}
          </ul>
        )}
        {s.target && (
          <>
            <label>
              {t('frequencyLabel')} · {t('target')} {s.target.frequency.toFixed(2)}
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={frequency}
                onChange={(e) => {
                  const f = Number(e.target.value);
                  setFrequency(f);
                  send({ type: 'adjust', frequency: f, phase });
                }}
              />
            </label>
            <label>
              {t('phase')} · {t('target')} {s.target.phase.toFixed(2)}
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={phase}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setPhase(v);
                  send({ type: 'adjust', frequency, phase: v });
                }}
              />
            </label>
          </>
        )}
        {p.challenge === 'symbols' && (
          <>
            <p>
              {s.target?.symbols
                .map((v, i) => `${i < p.symbolIndex ? '✓' : ''}${['△', '□', '◇', '○'][v]}`)
                .join(' → ')}
            </p>
            {(['triangle', 'square', 'diamond', 'circle'] as const).map((name, symbol) => (
              <button key={name} onClick={() => send({ type: 'symbol', symbol })}>
                {t(name)}
              </button>
            ))}
          </>
        )}
        {p.challenge === 'rhythm' && (
          <>
            <p>
              {t('assisted')} · {p.beats}/{s.rules.rhythmBeats} ·{' '}
              {Math.max(0, (s.nextBeatAt ?? 0) - s.time).toFixed(1)} s
            </p>
            <button
              disabled={s.nextBeatAt !== null && s.time < s.nextBeatAt}
              onClick={() => send({ type: 'beat' })}
            >
              {t('tap')}
            </button>
          </>
        )}
        {p.challenge === 'cooperative' && (
          <button onClick={() => send({ type: 'ready' })}>{t('readyAction')}</button>
        )}
        <progress aria-label={t('coherence')} value={p.coherence} max={100} />
        <progress
          aria-label={t(
            p.stage === 'scan' ? 'scan' : p.stage === 'stabilize' ? 'stabilize' : 'lock',
          )}
          value={p.stage === 'scan' ? p.scan : p.stage === 'stabilize' ? p.stability : p.lock}
          max={1}
        />
        <button onClick={() => send({ type: 'cancel' })}>{t('cancel')}</button>
      </fieldset>
      {s.result && s.result.outcome !== 'captured' && (
        <button disabled={disabled || s.time < s.retryAt} onClick={() => send({ type: 'retry' })}>
          {t('retry')}
        </button>
      )}
    </section>
  );
}

function Session({ controller, locale }: { controller: MissionController; locale: Locale }) {
  const view = useStore(controller.store);
  return <MissionSessionView view={view} send={controller.send.bind(controller)} locale={locale} />;
}

export function MissionSessionView({
  view,
  send,
  locale,
  serverManaged = false,
  catalog: providedCatalog = missionCatalog,
}: {
  view: MissionView;
  send(action: MissionAction): void;
  locale: Locale;
  serverManaged?: boolean;
  catalog?: MissionCatalog;
}) {
  const s = view.snapshot;
  const sound = useSceneAudio(!serverManaged);
  useEffect(() => {
    if (!sound || !s) return;
    if (view.status !== 'active') {
      sound.audio.pause();
      return;
    }
    sound.missionSnapshot(s, view.actorId);
  }, [sound, s, view.actorId, view.status]);
  const catalog = view.catalog ?? providedCatalog;
  const t = (k: MissionCopyKey) =>
    missionTranslate(locale, k)
      .replace(
        '{hazard}',
        String(
          Math.round(
            gameModeHazardSeconds(catalog.rules, s?.gameMode?.definition, s?.time ?? 0) * 100,
          ) / 100,
        ),
      )
      .replace('{hold}', String(catalog.rules.launchHoldSeconds))
      .replace('{countdown}', String(catalog.rules.countdownSeconds));
  const ux = (k: Parameters<typeof experienceTranslate>[1]) => experienceTranslate(locale, k);
  const [leaving, setLeaving] = useState(false);
  const [confirmation, setConfirmation] = useState<number | null>(null);
  if (!s)
    return (
      <p role={view.status === 'error' ? 'alert' : 'status'}>
        {view.status === 'error' ? ux('connectionError') : t(view.status)}
      </p>
    );
  const me = s.actors.find((a) => a.id === view.actorId);
  const busy = s.channels.some((c) => c.actorId === view.actorId);
  const disabled = view.status !== 'active' || view.pending;
  const nodeName = (id: string) => catalog.nodes.find((n) => n.id === id)?.name[locale] ?? id;
  const playing = ['Exploring', 'Extraction'].includes(s.phase);
  const missing =
    s.objectives.some((o) => o.required && o.state !== 'Satisfied') ||
    s.actors.some(
      (a) => ['Active', 'Downed'].includes(a.status) && a.nodeId !== catalog.extractionNode,
    ) ||
    s.cargo.some((c) => c.custody === 'carried');
  const myCargo = s.cargo.find((c) => c.owner === me?.id && c.custody === 'carried');
  const canAct = !disabled && playing && me?.status === 'Active' && !busy;
  const reward = s.rewards.find((r) => r.playerId === view.actorId);
  const ct = (k: Parameters<typeof characterTranslate>[1]) => characterTranslate(locale, k);
  const profile = s.characters?.[view.actorId];
  const role = characterCatalog.roles.find((r) => r.id === me?.character?.roleId);
  const text = (key: string) => characterCatalog.strings[locale][key] ?? key;
  const errorText =
    view.error === 'locked' ||
    view.error === 'prerequisite' ||
    view.error === 'funds' ||
    view.error === 'points' ||
    view.error === 'max'
      ? ct(characterErrorCopy(view.error))
      : view.error
        ? t(view.error === 'position' ? 'positionError' : view.error)
        : '\u00a0';
  return (
    <>
      {view.status === 'disconnected' && <p role="alert">{ux('disconnected')}</p>}
      {view.status === 'error' && <p role="alert">{ux('connectionError')}</p>}
      <aside className="mission-next" aria-label={ux('nextAction')}>
        <strong>{ux('nextAction')}</strong>
        <p>
          {ux(
            playing
              ? s.phase === 'Extraction'
                ? 'extraction'
                : 'exploring'
              : s.manifest
                ? reward
                  ? 'returnBase'
                  : 'pendingSave'
                : 'prepare',
          )}
        </p>
      </aside>
      {s.gameMode?.definition.id === 'relaxed' && (
        <p className="training-instruction">{ux('relaxedActive')}</p>
      )}
      <div className="mission-status">
        <strong>{t(s.phase)}</strong>
        <span>{s.id}</span>
        {playing && (
          <strong>
            {t('time')}:{' '}
            {s.gameMode?.definition.gameplay.deadlineSeconds === null
              ? '∞'
              : Math.max(0, Math.ceil(catalog.rules.deadlineSeconds - s.time))}{' '}
            s
            {s.gameMode?.definition.gameplay.waveSeconds &&
              ` · ${Math.floor(s.time / s.gameMode.definition.gameplay.waveSeconds)}`}
          </strong>
        )}
      </div>
      <p role="status" className="mission-feedback">
        {disabled ? t(view.pending ? 'pending' : view.status) : errorText}
      </p>
      {profile && (
        <details className="mission-card" open={s.phase === 'Created'}>
          <summary>
            {ct('title')} · {role && text(role.name)}
          </summary>
          <p>{view.roomId ? ct('onlineScope') : ct('soloScope')}</p>
          <CharacterPanel
            profile={profile}
            locale={locale}
            editable={!disabled && ['Created', 'Preparing'].includes(s.phase)}
            onAction={(action) => send({ type: 'character', action })}
          />
        </details>
      )}
      {playing && me?.character && role && (
        <section className="mission-card" aria-label={ct('active')}>
          <h2>{text(role.active.name)}</h2>
          <p>{text(role.active.description)}</p>
          <p>
            {ct('cooldown')}: {Math.max(0, me.character.readyAt - s.time).toFixed(1)} s ·{' '}
            {ct('effectUntil')}: {Math.max(0, me.character.activeUntil - s.time).toFixed(1)} s
          </p>
          <button
            disabled={!canAct || s.phase !== 'Exploring' || s.time < me.character.readyAt}
            onClick={() => send({ type: 'ability' })}
          >
            {ct('activate')}
          </button>
          {me.character.trail.length > 0 && (
            <p role="status">
              {ct('knownTrail')}: {me.character.trail.map(nodeName).join(' → ')}
            </p>
          )}
        </section>
      )}
      {['Created', 'Preparing', 'Loading'].includes(s.phase) && (
        <section className="mission-card" aria-label={t('briefing')}>
          <h2>
            {t('briefing')} · {s.definition.name[locale]}
          </h2>
          <p>
            {t(s.gameMode?.definition.gameplay.deadlineSeconds === null ? 'rulesUntimed' : 'rules')}
          </p>
          {s.definition.training && <p>{t('noRewards')}</p>}
          <fieldset disabled={disabled}>
            {s.phase === 'Created' && (
              <button onClick={() => send({ type: 'prepare' })}>{t('prepare')}</button>
            )}
            {s.phase === 'Preparing' && (
              <>
                <label>
                  {t('mission')}
                  <select
                    value={s.definition.id}
                    onChange={(e) =>
                      send({
                        type: 'configure',
                        definitionId: e.target.value,
                        difficulty: s.difficulty,
                      })
                    }
                  >
                    {catalog.missions.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name[locale]}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t('difficulty')}
                  <select
                    value={s.difficulty}
                    disabled={!!s.gameMode}
                    onChange={(e) =>
                      send({
                        type: 'configure',
                        definitionId: s.definition.id,
                        difficulty: e.target.value as MissionSnapshot['difficulty'],
                      })
                    }
                  >
                    {(['guided', 'standard', 'unstable'] as const).map((d) => (
                      <option key={d} value={d}>
                        {t(d)} ×{catalog.rules.difficulty[d]}
                      </option>
                    ))}
                  </select>
                </label>
                <button onClick={() => send({ type: 'ready' })}>
                  {t('ready')} {me?.ready ? '✓' : ''}
                </button>
                <button onClick={() => send({ type: 'deploy' })}>{t('deploy')}</button>
              </>
            )}
            {s.phase === 'Loading' && (
              <>
                <p>{t('loadHint')}</p>
                <button disabled={me?.loaded} onClick={() => send({ type: 'loaded' })}>
                  {t('loaded')}
                </button>
              </>
            )}
          </fieldset>
        </section>
      )}
      <div className="mission-columns">
        <section className="mission-card" aria-label={t('tracker')}>
          <h2>{t('tracker')}</h2>
          <ul className="mission-objectives">
            {s.objectives.map((o) => (
              <li key={o.id}>
                <strong>{o.label[locale]}</strong>
                <span>
                  {t(o.required ? 'required' : 'optional')}
                  {o.hidden ? ` · ${t('hidden')}` : ''}
                  {o.participants > 1 ? ` · ${t('cooperative')} ×${o.participants}` : ''}
                  {o.withinSeconds ? ` · ${o.withinSeconds}s` : ''}
                </span>
                <span>
                  {o.current}/{o.target} · {t(o.state)}
                </span>
              </li>
            ))}
          </ul>
        </section>
        <section className="mission-card" aria-label={t('roster')}>
          <h2>{t('roster')}</h2>
          {s.actors.map((a) => (
            <div key={a.id} className="mission-member">
              <strong>{a.id === me?.id ? t('you') : a.id}</strong>
              <span>
                {nodeName(a.nodeId)} · {t(a.status)} ·{' '}
                {t(a.connected ? 'connected' : 'disconnected')}
                {a.ready && ' ✓'}
              </span>
              {playing && a.status === 'Downed' && (
                <button
                  disabled={disabled || busy || a.nodeId !== me?.nodeId}
                  onClick={() => send({ type: 'revive', targetId: a.id })}
                >
                  {t('revive')}
                </button>
              )}
            </div>
          ))}
        </section>
      </div>
      {playing && (
        <>
          <section className="mission-card" aria-label={t('map')}>
            <h2>{t('map')}</h2>
            <p>
              {t('position')}: <strong>{me && nodeName(me.nodeId)}</strong>
            </p>
            <div className="mission-map">
              {catalog.nodes.map((n) => (
                <button
                  key={n.id}
                  aria-current={me?.nodeId === n.id ? 'location' : undefined}
                  disabled={
                    !canAct || !catalog.nodes.find((v) => v.id === me?.nodeId)?.links.includes(n.id)
                  }
                  onClick={() => send({ type: 'move', nodeId: n.id })}
                >
                  {n.name[locale]}
                  <small>{n.links.map(nodeName).join(' ↔ ')}</small>
                </button>
              ))}
            </div>
            {catalog.nodes.find((n) => n.id === me?.nodeId)?.hazard && (
              <p role="alert">{t('hazard')}</p>
            )}
            {catalog.nodes.find((n) => n.id === me?.nodeId)?.task && (
              <button disabled={!canAct} onClick={() => send({ type: 'task' })}>
                {t('task')}
              </button>
            )}
            {s.channels
              .filter((c) => c.actorId === me?.id)
              .map((c) => (
                <progress
                  key={c.type}
                  aria-label={t('pending')}
                  max={c.duration}
                  value={c.elapsed}
                />
              ))}
            <button disabled={disabled} onClick={() => send({ type: 'cancel' })}>
              {t('cancel')}
            </button>
          </section>
          <section className="mission-card" aria-label={t('cargo')}>
            <h2>{t('cargo')}</h2>
            {!s.cargo.some(
              (c) =>
                c.custody === 'escrow' ||
                c.owner === me?.id ||
                (c.custody === 'world' && c.nodeId === me?.nodeId),
            ) && <p>{ux('emptyCargo')}</p>}
            <div className="mission-items">
              {s.cargo
                .filter(
                  (c) =>
                    c.custody === 'escrow' ||
                    c.owner === me?.id ||
                    (c.custody === 'world' && c.nodeId === me?.nodeId),
                )
                .map((c) => (
                  <article key={c.id}>
                    <strong>
                      {t(c.special ? 'special' : c.kind === 'artifact' ? 'artifact' : 'spirit')} ·{' '}
                      {c.value}
                    </strong>
                    <small>
                      {c.id} · {t(c.custody)}
                    </small>
                    <div>
                      {c.custody === 'world' && (
                        <button
                          disabled={!canAct || !!myCargo}
                          onClick={() => send({ type: 'pickup', itemId: c.id })}
                        >
                          {t('pickup')}
                        </button>
                      )}
                      {c.custody === 'carried' && (
                        <>
                          <button
                            disabled={!canAct}
                            onClick={() => send({ type: 'drop', itemId: c.id })}
                          >
                            {t('drop')}
                          </button>
                          <button
                            disabled={!canAct || me?.nodeId !== catalog.extractionNode}
                            onClick={() => send({ type: 'deposit', itemId: c.id })}
                          >
                            {t('deposit')}
                          </button>
                        </>
                      )}
                      {c.custody === 'escrow' && (
                        <button
                          disabled={!canAct || !!myCargo || me?.nodeId !== catalog.extractionNode}
                          onClick={() => send({ type: 'withdraw', itemId: c.id })}
                        >
                          {t('withdraw')}
                        </button>
                      )}
                    </div>
                  </article>
                ))}
            </div>
          </section>
          {me?.nodeId === catalog.ghostNode && (
            <CaptureConsole
              snapshot={s.capture}
              locale={locale}
              disabled={!playing || me.status !== 'Active' || busy || view.status !== 'active'}
              send={(action) => send({ type: 'capture', attempt: s.capture.attempt, action })}
            />
          )}
          <section className="mission-card" aria-label={t('extraction')}>
            <h2>{t('extraction')}</h2>
            <p>
              {t(
                s.gameMode?.definition.gameplay.deadlineSeconds === null ? 'rulesUntimed' : 'rules',
              )}
            </p>
            {missing && (
              <label className="mission-confirm">
                <input
                  type="checkbox"
                  checked={confirmation === s.revision}
                  onChange={(e) => setConfirmation(e.target.checked ? s.revision : null)}
                />
                {t('confirm')}
              </label>
            )}
            <p>{t('warning')}</p>
            <button
              disabled={
                !canAct ||
                me?.nodeId !== catalog.extractionNode ||
                s.phase !== 'Exploring' ||
                (missing && confirmation !== s.revision)
              }
              onClick={() => send({ type: 'launch', confirmedRevision: confirmation })}
            >
              {t('launch')}
            </button>
            {s.launch && (
              <p role="status">
                {t('countdown')}: {Math.max(0, s.launch.duration - s.launch.elapsed).toFixed(1)} s ·{' '}
                {s.launch.operator}
              </p>
            )}
          </section>
          {!serverManaged && (
            <button disabled={disabled} onClick={() => setLeaving(true)}>
              {t('leave')}
            </button>
          )}
        </>
      )}
      <ConfirmDialog
        open={leaving}
        title={ux('leave')}
        description={ux('leaveHint')}
        confirmLabel={ux('confirm')}
        cancelLabel={ux('cancel')}
        onConfirm={() => {
          send({ type: 'leave' });
          setLeaving(false);
        }}
        onClose={() => setLeaving(false)}
      />
      {s.manifest && (
        <section className="mission-card" aria-label={t('results')}>
          <h2>
            {t('results')} · {t(s.manifest.outcome)}
          </h2>
          <p>
            {t(s.manifest.reason === 'launch' ? 'launchReason' : s.manifest.reason)} ·{' '}
            {s.manifest.returned}/{s.manifest.players.length}
          </p>
          <p>
            {t('artifacts')}:{' '}
            {s.manifest.cargo.filter((c) => c.kind === 'artifact').reduce((v, c) => v + c.value, 0)}{' '}
            · {t('spirits')}: {s.manifest.cargo.filter((c) => c.kind === 'spirit').length}
          </p>
          {!serverManaged && (
            <button disabled={disabled} onClick={() => send({ type: 'settle' })}>
              {t('settle')}
            </button>
          )}
          {reward && (
            <>
              <p role="status">{t('settled')}</p>
              {profile && (
                <details>
                  <summary>
                    {ct('progression')} · {profile.xp} XP
                  </summary>
                  <CharacterPanel
                    profile={profile}
                    locale={locale}
                    editable={false}
                    initialTab="progression"
                    onAction={() => undefined}
                  />
                </details>
              )}
              <h3>
                {reward.credits} {t('credits')} · {reward.research} {t('research')}
              </h3>
              <dl>
                {(['artifacts', 'spirits', 'objectives', 'members', 'multiplier'] as const).map(
                  (k) => (
                    <div key={k}>
                      <dt>{t(k)}</dt>
                      <dd>{reward.breakdown[k]}</dd>
                    </div>
                  ),
                )}
              </dl>
            </>
          )}
        </section>
      )}
    </>
  );
}
export default function MissionOperations({
  serverUrl,
  onExit,
  initialDefinitionId = 'collection',
  initialMode = 'solo',
  onBase,
}: {
  serverUrl: string;
  initialDefinitionId?: string;
  initialMode?: 'solo' | 'host';
  onBase?(): void;
  onExit(): void;
}) {
  const locale = useUiStore((s) => s.locale),
    setLocale = useUiStore((s) => s.setLocale);
  const t = (k: MissionCopyKey) => missionTranslate(locale, k);
  const [roomCode, setRoomCode] = useState(
    () => new URLSearchParams(location.hash.split('?')[1]).get('room') ?? '',
  );
  const [session, setSession] = useState<{
    mode: 'solo' | 'host' | 'join';
    key: number;
    roomId: string;
  }>({
    mode: new URLSearchParams(location.hash.split('?')[1]).has('room') ? 'join' : initialMode,
    key: 0,
    roomId: new URLSearchParams(location.hash.split('?')[1]).get('room') ?? '',
  });
  const [connection] = useState(() =>
    createStore<{ controller: MissionController | null }>(() => ({ controller: null })),
  );
  const controller = useStore(connection, (s) => s.controller);
  const [pendingChange, setPendingChange] = useState<(() => void) | null>(null);
  const ux = (k: Parameters<typeof experienceTranslate>[1]) => experienceTranslate(locale, k);
  const requestChange = (action: () => void) => {
    const s = controller?.store.getState().snapshot;
    if (
      s &&
      (['Preparing', 'Loading', 'Exploring', 'Extraction'].includes(s.phase) ||
        (s.manifest && !s.rewards.some((r) => r.playerId === controller?.store.getState().actorId)))
    )
      setPendingChange(() => action);
    else action();
  };
  useEffect(() => {
    const current = new MissionController(
      session.mode === 'solo' && useUiStore.getState().relaxed ? { modeId: 'relaxed' } : undefined,
    );
    connection.setState({ controller: current });
    if (session.mode === 'solo') {
      current.startSolo(initialDefinitionId);
    } else
      void current.startOnline(
        serverUrl,
        session.mode === 'join' ? session.roomId : undefined,
        initialDefinitionId,
      );
    return () => current.dispose();
  }, [session, serverUrl, connection, initialDefinitionId]);
  const view = useStore(controller?.store ?? empty.store);
  return (
    <main className="mission-operations">
      <header>
        <h1>{t('title')}</h1>
        <SessionSettings serverUrl={serverUrl} />
        <label>
          {t('language')}
          <select value={locale} onChange={(e) => setLocale(e.target.value === 'en' ? 'en' : 'vi')}>
            <option value="vi">VI</option>
            <option value="en">EN</option>
          </select>
        </label>
        <button onClick={() => requestChange(onExit)}>{t('back')}</button>
      </header>
      <p>{t('scope')}</p>
      <div className="mission-toolbar">
        <button
          onClick={() =>
            requestChange(() => setSession((s) => ({ mode: 'solo', key: s.key + 1, roomId: '' })))
          }
        >
          {t('solo')}
        </button>
        <button
          onClick={() =>
            requestChange(() => setSession((s) => ({ mode: 'host', key: s.key + 1, roomId: '' })))
          }
        >
          {t('host')}
        </button>
        <label>
          {t('room')}
          <input maxLength={100} value={roomCode} onChange={(e) => setRoomCode(e.target.value)} />
        </label>
        <button
          disabled={!roomCode.trim()}
          onClick={() =>
            requestChange(() =>
              setSession((s) => ({ mode: 'join', key: s.key + 1, roomId: roomCode.trim() })),
            )
          }
        >
          {t('join')}
        </button>
        {view.roomId && (
          <>
            <output aria-label={t('room')}>{view.roomId}</output>
            <a
              href={`${location.pathname}${location.search}#missions?room=${encodeURIComponent(view.roomId)}`}
            >
              {baseTranslate(locale, 'invite')}
            </a>
          </>
        )}
      </div>
      {pendingChange && (
        <ConfirmDialog
          open
          title={ux('leave')}
          description={
            view.snapshot?.manifest &&
            !view.snapshot.rewards.some((r) => r.playerId === view.actorId)
              ? ux('pendingSave')
              : ux('leaveHint')
          }
          confirmLabel={ux('confirm')}
          cancelLabel={ux('cancel')}
          onConfirm={() => {
            pendingChange();
            setPendingChange(null);
          }}
          onClose={() => setPendingChange(null)}
        />
      )}
      {view.status === 'error' && (
        <button onClick={() => setSession((s) => ({ ...s, key: s.key + 1 }))}>{ux('retry')}</button>
      )}
      {view.snapshot?.manifest && onBase && (
        <button
          disabled={view.pending || !view.snapshot.rewards.some((r) => r.playerId === view.actorId)}
          onClick={() => requestChange(onBase)}
        >
          {ux('returnBase')}
        </button>
      )}
      {controller && <Session key={session.key} controller={controller} locale={locale} />}
    </main>
  );
}
const empty = new MissionController();
