import { useEffect, useRef, useState } from 'react';
import { useStore } from 'zustand';
import {
  artifactRarities,
  type CaptureAction,
  type CaptureSnapshot,
  type Locale,
} from '@da-hanh/shared';
import { captureOptionsSchema, type CaptureOptions } from '@da-hanh/protocol';
import { ghostCatalog } from '@da-hanh/content';
import { ResonanceController } from '@/runtime/ResonanceController';
import { AudioManager } from '@/rendering/AudioManager';
import { captureTranslate, type CaptureCopyKey } from '@/i18n/capture';
import { useUiStore } from '@/ui/store';
import './capture.css';

const stages = ['detect', 'scan', 'identify', 'stabilize', 'tune', 'challenge', 'seal'] as const;
const glyphs = ['△', '□', '◇', '○'];
const glyphNames = ['triangle', 'square', 'diamond', 'circle'] as const;
type Copy = (key: CaptureCopyKey) => string;
function Trace({
  frequency,
  phase,
  target,
  targetPhase,
}: {
  frequency: number;
  phase: number;
  target: number;
  targetPhase: number;
}) {
  const path = (f: number, p: number) =>
    Array.from(
      { length: 121 },
      (_, i) =>
        `${i ? 'L' : 'M'}${i * 3},${55 + Math.sin((i / 120) * Math.PI * (2 + f * 6) + p * Math.PI * 2) * 30}`,
    ).join(' ');
  return (
    <svg className="capture-trace" viewBox="0 0 360 110" aria-hidden="true">
      <path
        className="capture-trace-grid"
        d="M0 25H360M0 55H360M0 85H360M90 0V110M180 0V110M270 0V110"
      />
      <path className="capture-target" d={path(target, targetPhase)} />
      <path className="capture-signal" d={path(frequency, phase)} />
    </svg>
  );
}
function Resonator({ snapshot, t }: { snapshot: CaptureSnapshot | null; t: Copy }) {
  const completed = snapshot?.result?.outcome === 'captured';
  return (
    <div className={`capture-resonator ${completed ? 'is-sealed' : ''}`} aria-hidden="true">
      <svg viewBox="0 0 360 360">
        <defs>
          <radialGradient id="capture-glow">
            <stop stopColor="currentColor" stopOpacity=".22" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="180" cy="180" r="165" fill="url(#capture-glow)" stroke="none" />
        <g className="capture-orbit">
          <circle cx="180" cy="180" r="143" strokeDasharray="3 14" />
          <path d="M180 29V48M180 312V331M29 180H48M312 180H331" />
        </g>
        <g className="capture-orbit-inner">
          <circle cx="180" cy="180" r="115" strokeDasharray="170 55" />
          <path d="M180 65L280 238H80Z" />
        </g>
        <path
          className="capture-spirit"
          d="M180 112C140 112 127 148 140 177L126 223L155 211L180 240L205 211L234 223L220 177C233 148 220 112 180 112Z"
        />
        <path d="M160 168H171M189 168H200M166 192Q180 202 194 192" />
        {completed && (
          <path
            className="capture-box"
            d="M118 250V140L180 112L242 140V250L180 279ZM118 140L180 169L242 140M180 169V279"
          />
        )}
      </svg>
      <span>{completed ? t('captured') : '13 / R'}</span>
    </div>
  );
}

function SessionPanel({
  controller,
  locale,
  t,
  audio,
}: {
  controller: ResonanceController;
  locale: Locale;
  t: Copy;
  audio: AudioManager;
}) {
  const state = useStore(controller.store);
  const snapshot = state.snapshot;
  const lastCue = useRef(-1);
  const beatCue = useRef<number | null>(null);
  const [hypothesis, setHypothesis] = useState(ghostCatalog.ghosts[0]!.id);
  const [audible, setAudible] = useState(false);
  const [frequency, setFrequency] = useState(0.5);
  const [phase, setPhase] = useState(0);
  const [volume, setVolume] = useState(0.25);
  useEffect(() => {
    if (!snapshot || !audible || state.paused || state.status !== 'active' || document.hidden) {
      audio.pause();
      return;
    }
    if (lastCue.current !== snapshot.revision) {
      lastCue.current = snapshot.revision;
      audio.cue(
        snapshot.result?.outcome === 'captured'
          ? 'finish'
          : snapshot.feedback === 'incorrect' || snapshot.result
            ? 'blocked'
            : 'use',
      );
    }
    if (
      snapshot.progress.challenge === 'rhythm' &&
      snapshot.nextBeatAt !== null &&
      snapshot.time >= snapshot.nextBeatAt - snapshot.rules.beatWindow &&
      beatCue.current !== snapshot.nextBeatAt
    ) {
      beatCue.current = snapshot.nextBeatAt;
      audio.cue('place');
    }
  }, [snapshot, audible, audio, state.paused, state.status]);
  if (!snapshot) return <p role="status">{t(state.status === 'error' ? 'error' : 'connecting')}</p>;
  const p = snapshot.progress;
  const me = snapshot.actors.find((a) => a.id === state.actorId);
  const primary = snapshot.primary === null || snapshot.primary === state.actorId;
  const send = (action: CaptureAction) => {
    if (audible) void audio.unlock();
    controller.send(action);
  };
  const adjust = (patch: Partial<{ frequency: number; phase: number }>) => {
    const next = { frequency, phase, ...patch };
    setFrequency(next.frequency);
    setPhase(next.phase);
    send({ type: 'adjust', ...next });
  };
  const remaining = snapshot.nextBeatAt === null ? 0 : snapshot.nextBeatAt - snapshot.time;
  const insideBeat = Math.abs(remaining) <= snapshot.rules.beatWindow;
  const rhythmCooling =
    snapshot.assistedRhythm &&
    p.beats > 0 &&
    remaining > snapshot.rules.beatSeconds - snapshot.rules.beatWindow * 2;
  const stepIndex = p.stage === 'ended' ? 7 : stages.indexOf(p.stage);
  return (
    <>
      <div className="capture-session-meta">
        <span>{controller.network ? `${t('room')}: ${state.roomId}` : t('soloSession')}</span>
        <span>
          {t('attempt')} {snapshot.attempt} · {t('difficulty')} ×
          {snapshot.rules.difficulty.toFixed(2)}
        </span>
        <strong>
          {t('time')}:{' '}
          {snapshot.deadline === null
            ? '—'
            : Math.max(0, Math.ceil(snapshot.deadline - snapshot.time))}{' '}
          s
        </strong>
      </div>
      {controller.network && <p className="capture-note">{t('networkHint')}</p>}
      <ol className="capture-steps" aria-label={t('title')}>
        {stages.map((stage, i) => (
          <li
            key={stage}
            aria-current={p.stage === stage ? 'step' : undefined}
            className={i < stepIndex ? 'is-done' : ''}
          >
            <span>{i < stepIndex ? '✓' : `0${i + 1}`}</span>
            {t(stage)}
          </li>
        ))}
      </ol>
      <div className="capture-layout">
        <aside className="capture-field" data-paused={state.paused || state.status !== 'active'}>
          <p className="dh-eyebrow">RESONANCE / {snapshot.identifiedAs ?? '—'}</p>
          <Resonator snapshot={snapshot} t={t} />
          <label>
            {t('coherence')} <strong>{p.coherence.toFixed(0)}%</strong>
            <progress value={p.coherence} max={100} />
          </label>
          <p>
            {t('mistakesLabel')} {p.mistakes} / {snapshot.rules.maxMistakes}
          </p>
          <p role="status" className="capture-feedback">
            {t(snapshot.feedback)}
          </p>
          <div className="capture-operators">
            {snapshot.actors.map((actor, i) => (
              <div key={actor.id}>
                <span>
                  {i + 1}. {t(actor.id === snapshot.primary ? 'operator' : 'helper')}{' '}
                  {actor.id === state.actorId ? `(${t('you')})` : ''}
                </span>
                <strong>{t(actor.ready ? 'readyState' : 'pending')}</strong>
              </div>
            ))}
          </div>
        </aside>
        <section className="capture-console" aria-labelledby="capture-current-stage">
          <p className="dh-eyebrow">
            {p.challenge
              ? `LOCK / 0${['frequency', 'waveform', 'symbols', 'rhythm', 'cooperative'].indexOf(p.challenge) + 1}`
              : 'STATION 13 / CONTROL'}
          </p>
          <h2 id="capture-current-stage" tabIndex={-1}>
            {t(p.challenge ?? p.stage)}
          </h2>
          <p>{t(`${p.challenge ?? p.stage}Help` as CaptureCopyKey)}</p>
          {state.status !== 'active' && <p role="alert">{t(state.status)}</p>}
          {state.paused && <p role="status">{t('paused')}</p>}
          {state.rejected > 0 && (
            <p role="status" className="capture-note">
              {t('rejected')}
            </p>
          )}
          {!primary && !p.challenge && p.stage !== 'ended' && <p>{t('waiting')}</p>}
          <fieldset
            className="capture-controls"
            disabled={state.paused || state.status !== 'active' || p.stage === 'ended'}
          >
            {p.stage === 'detect' && (
              <button onClick={() => send({ type: 'detect' })}>{t('activate')}</button>
            )}
            {p.stage === 'scan' && (
              <>
                <progress aria-label={t('scan')} max={1} value={p.scan} />
                <button disabled={!primary} onClick={() => send({ type: 'scan' })}>
                  {t('beginScan')}
                </button>
              </>
            )}
            {snapshot.evidence.length > 0 && (
              <details open={p.stage === 'identify'}>
                <summary>{t('evidence')}</summary>
                <ul>
                  {snapshot.evidence.map((e) => (
                    <li key={e.code}>
                      {e.type} · {e.code}
                    </li>
                  ))}
                </ul>
              </details>
            )}
            {p.stage === 'identify' && (
              <>
                <label>
                  {t('species')}
                  <select value={hypothesis} onChange={(e) => setHypothesis(e.target.value)}>
                    {ghostCatalog.ghosts.map((g) => (
                      <option key={g.id} value={g.id}>
                        {ghostCatalog.strings[locale][g.name]}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  disabled={!primary}
                  onClick={() => send({ type: 'identify', speciesId: hypothesis })}
                >
                  {t('confirm')}
                </button>
              </>
            )}
            {p.stage === 'stabilize' && (
              <>
                <progress aria-label={t('stabilize')} value={p.stability} max={1} />
                <button disabled={!primary} onClick={() => send({ type: 'stabilize' })}>
                  {t('anchor')}
                </button>
              </>
            )}
            {snapshot.target && (
              <div className="capture-tuning">
                <Trace
                  frequency={frequency}
                  phase={phase}
                  target={snapshot.target.frequency}
                  targetPhase={snapshot.target.phase}
                />
                <label>
                  {t('frequencyLabel')} <strong>{frequency.toFixed(2)}</strong>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    value={frequency}
                    onChange={(e) => adjust({ frequency: Number(e.target.value) })}
                  />
                </label>
                <p>
                  {t('target')}: {snapshot.target.frequency.toFixed(2)} · {t('tolerance')}: ±
                  {snapshot.rules.tolerance.toFixed(3)}
                </p>
                {p.challenge === 'waveform' && (
                  <>
                    <label>
                      {t('phase')} <strong>{phase.toFixed(2)}</strong>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.01"
                        value={phase}
                        onChange={(e) => adjust({ phase: Number(e.target.value) })}
                      />
                    </label>
                    <p>
                      {t('target')}: {snapshot.target.phase.toFixed(2)}
                    </p>
                  </>
                )}
              </div>
            )}
            {p.stage === 'tune' && (
              <button disabled={!primary} onClick={() => send({ type: 'start' })}>
                {t('start')}
              </button>
            )}
            {['frequency', 'waveform', 'cooperative'].includes(p.challenge ?? '') && (
              <label>
                {t('lock')} <progress max={1} value={p.lock} />
              </label>
            )}
            {p.challenge === 'symbols' && (
              <>
                <ol className="capture-symbol-sequence" aria-label={t('symbols')}>
                  {snapshot.target?.symbols.map((symbol, i) => (
                    <li key={i} aria-current={i === p.symbolIndex ? 'step' : undefined}>
                      {i + 1}. {glyphs[symbol]} {t(glyphNames[symbol]!)}{' '}
                      {i < p.symbolIndex ? '✓' : ''}
                    </li>
                  ))}
                </ol>
                <div className="capture-symbol-buttons">
                  {glyphNames.map((name, symbol) => (
                    <button
                      key={name}
                      disabled={!primary}
                      onClick={() => send({ type: 'symbol', symbol })}
                    >
                      <b>{glyphs[symbol]}</b>
                      {t(name)}
                    </button>
                  ))}
                </div>
              </>
            )}
            {p.challenge === 'rhythm' && (
              <div className="capture-rhythm">
                <p>
                  {snapshot.assistedRhythm
                    ? t('assisted')
                    : `${t('nextBeat')}: ${remaining.toFixed(1)} s · ±${snapshot.rules.beatWindow.toFixed(2)} s`}
                </p>
                <progress
                  aria-label={t('rhythm')}
                  max={snapshot.rules.rhythmBeats}
                  value={p.beats}
                />
                <p>
                  {p.beats} / {snapshot.rules.rhythmBeats}
                </p>
                <button
                  className={insideBeat ? 'in-window' : ''}
                  disabled={!primary || rhythmCooling}
                  onClick={() => send({ type: 'beat' })}
                >
                  {insideBeat && !snapshot.assistedRhythm ? t('now') : t('tap')}
                </button>
              </div>
            )}
            {p.challenge === 'cooperative' && (
              <button disabled={me?.ready} onClick={() => send({ type: 'ready' })}>
                {t(me?.ready ? 'readyState' : 'readyAction')}
              </button>
            )}
            {p.stage === 'seal' && (
              <button disabled={!primary} onClick={() => send({ type: 'seal' })}>
                {t('closeBox')}
              </button>
            )}
          </fieldset>
          {snapshot.result && (
            <div className="capture-result" role="status">
              <h3>{t(snapshot.result.outcome)}</h3>
              {snapshot.result.reward && (
                <>
                  <p>
                    {t('reward')}: {snapshot.result.reward.credits} {t('credits')} ·{' '}
                    {snapshot.result.reward.research} {t('research')}
                  </p>
                  <p>{t('rewardHint')}</p>
                  <code>{snapshot.result.sealedId}</code>
                </>
              )}
              {snapshot.result.outcome !== 'captured' && (
                <button
                  disabled={
                    snapshot.time < snapshot.retryAt || state.status !== 'active' || state.paused
                  }
                  onClick={() => send({ type: 'retry' })}
                >
                  {t('retry')}{' '}
                  {snapshot.time < snapshot.retryAt
                    ? `(${Math.ceil(snapshot.retryAt - snapshot.time)} s)`
                    : ''}
                </button>
              )}
            </div>
          )}
          <div className="capture-footer-controls">
            {!controller.network && (
              <button
                onClick={() => {
                  if (state.paused && audible) void audio.unlock();
                  else audio.pause();
                  controller.pause();
                }}
              >
                {t(state.paused ? 'resume' : 'pause')}
              </button>
            )}
            {!snapshot.result && snapshot.primary === state.actorId && (
              <button
                disabled={state.status !== 'active' || state.paused}
                onClick={() => send({ type: 'cancel' })}
              >
                {t('cancel')}
              </button>
            )}
            <button
              onClick={() => {
                void audio.unlock().then((ok) => setAudible(ok));
              }}
            >
              {t('enableAudio')}
            </button>
            <label>
              {t('audio')}
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={volume}
                onChange={(e) => {
                  setVolume(Number(e.target.value));
                  audio.setVolume(Number(e.target.value));
                }}
              />
            </label>
          </div>
        </section>
      </div>
    </>
  );
}

export default function CaptureLab({ serverUrl, onExit }: { serverUrl: string; onExit(): void }) {
  const locale = useUiStore((s) => s.locale);
  const reducedMotion = useUiStore((s) => s.reducedMotion);
  const setPreferences = useUiStore((s) => s.setPreferences);
  const setLocale = useUiStore((s) => s.setLocale);
  const t: Copy = (key) => captureTranslate(locale, key);
  const [options, setOptions] = useState<CaptureOptions>(() => captureOptionsSchema.parse({}));
  const [roomCode, setRoomCode] = useState('');
  const [mode, setMode] = useState<{ network: boolean; roomId?: string; serial: number } | null>(
    null,
  );
  const [resources, setResources] = useState<{
    controller: ResonanceController;
    audio: AudioManager;
  } | null>(null);
  // Each effect generation owns its resources, including StrictMode replay and pending joins.
  useEffect(() => {
    if (!mode) return;
    const controller = new ResonanceController(mode.network),
      audio = new AudioManager();
    let alive = true;
    void controller.start(serverUrl, options, mode.roomId).then(() => {
      if (alive) setResources({ controller, audio });
    });
    return () => {
      alive = false;
      controller.dispose();
      audio.dispose();
    };
  }, [mode, serverUrl, options]);
  const reset = () => {
    setResources(null);
    setMode(null);
  };
  const patch = (change: Partial<CaptureOptions>) =>
    setOptions((current) => ({ ...current, ...change }));
  return (
    <main className="capture-lab" data-reduced={reducedMotion}>
      <header className="capture-header">
        <div>
          <p className="dh-eyebrow">{t('station')}</p>
          <h1>{t('title')}</h1>
          <p>{t('intro')}</p>
        </div>
        <div className="capture-header-actions">
          <button onClick={() => setLocale(locale === 'vi' ? 'en' : 'vi')}>
            {locale === 'vi' ? 'English' : 'Tiếng Việt'}
          </button>
          <button onClick={onExit}>{t('back')}</button>
        </div>
      </header>
      <details className="capture-scope">
        <summary>{t('benchDetails')}</summary>
        <p>{t('scope')}</p>
      </details>
      <label className="capture-check">
        <input
          type="checkbox"
          checked={reducedMotion}
          onChange={(e) => setPreferences({ reducedMotion: e.target.checked })}
        />
        {t('motion')}
      </label>
      {!mode ? (
        <div className="capture-layout capture-setup">
          <aside className="capture-field">
            <p className="dh-eyebrow">RESONANCE CAPTURE / 2042</p>
            <Resonator snapshot={null} t={t} />
            <p>01 — 07 / {t('title')}</p>
          </aside>
          <section className="capture-console">
            <h2>{t('newSession')}</h2>
            <div className="capture-form-grid">
              <label>
                {t('species')}
                <select
                  value={options.speciesId}
                  onChange={(e) => patch({ speciesId: e.target.value })}
                >
                  {ghostCatalog.ghosts.map((g) => (
                    <option key={g.id} value={g.id}>
                      {ghostCatalog.strings[locale][g.name]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t('rarity')}
                <select
                  value={options.rarity}
                  onChange={(e) => patch({ rarity: e.target.value as CaptureOptions['rarity'] })}
                >
                  {artifactRarities.map((r) => (
                    <option key={r} value={r}>
                      {t(r)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t('equipment')}
                <select
                  value={options.equipment}
                  onChange={(e) =>
                    patch({ equipment: e.target.value as CaptureOptions['equipment'] })
                  }
                >
                  {(['baseline', 'calibrated'] as const).map((v) => (
                    <option key={v} value={v}>
                      {t(v)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t('spiritState')}
                <select
                  value={options.spiritState}
                  onChange={(e) =>
                    patch({ spiritState: e.target.value as CaptureOptions['spiritState'] })
                  }
                >
                  {(['weakened', 'restless'] as const).map((v) => (
                    <option key={v} value={v}>
                      {t(v)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              {t('anomaly')} {options.anomaly.toFixed(2)}
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={options.anomaly}
                onChange={(e) => patch({ anomaly: Number(e.target.value) })}
              />
            </label>
            <label className="capture-check">
              <input
                type="checkbox"
                checked={options.assistedRhythm}
                onChange={(e) => patch({ assistedRhythm: e.target.checked })}
              />
              {t('assist')}
            </label>
            <p className="capture-note">{t('assistHint')}</p>
            <div className="capture-footer-controls">
              <button onClick={() => setMode({ network: false, serial: Date.now() })}>
                {t('solo')}
              </button>
              <button onClick={() => setMode({ network: true, serial: Date.now() })}>
                {t('host')}
              </button>
            </div>
            <div className="capture-join">
              <label>
                {t('room')}
                <input
                  value={roomCode}
                  maxLength={32}
                  onChange={(e) => setRoomCode(e.target.value.trim())}
                />
              </label>
              <button
                disabled={!roomCode}
                onClick={() => setMode({ network: true, roomId: roomCode, serial: Date.now() })}
              >
                {t('join')}
              </button>
            </div>
          </section>
        </div>
      ) : (
        <>
          {resources ? (
            <SessionPanel key={mode.serial} {...resources} locale={locale} t={t} />
          ) : (
            <p role="status">{t('connecting')}</p>
          )}
          <button className="capture-new-session" onClick={reset}>
            {t('newSession')}
          </button>
        </>
      )}
    </main>
  );
}
