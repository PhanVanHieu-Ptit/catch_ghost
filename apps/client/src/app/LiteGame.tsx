import {
  Component,
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useState,
  type PropsWithChildren,
} from 'react';
import { useStore } from 'zustand';
import { GameButton, GameModal, Icon } from '@da-hanh/ui';
import { liteConfig } from '@da-hanh/content';
import type { LiteKit } from '@da-hanh/shared';
import { LiteSession } from '../runtime/LiteSession';
import type { LiteSessionController } from '../contracts/LiteSession.js';
import { liteArtifactName, liteTranslate, type LiteCopyKey } from '../i18n/lite';
import { useUiStore } from '../ui/store';
import { AudioMixer } from '../ui/AudioMixer';
import { VirtualJoystick } from './VirtualJoystick';
import { useInputPreferences } from './useInputPreferences';
import type { InputAction } from '../input/InputManager';
import { liteGuidance } from './liteGuidance';
import './lite.css';

const LiteScene = lazy(() => import('../rendering/LiteScene'));
const ArchivePreview = lazy(() => import('../rendering/ArchivePreview'));
class CanvasBoundary extends Component<
  PropsWithChildren<{ onFailure(): void }>,
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch() {
    this.props.onFailure();
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}
function useCopy(config = liteConfig) {
  const locale = useUiStore((s) => s.locale);
  const bindings = useUiStore((s) => s.bindings);
  const keyLabel = (action: InputAction) =>
    (bindings[action][0] ?? '—')
      .replace(/^(Key|Digit)/, '')
      .replace(/^(Shift|Control|Alt)(Left|Right)$/, '$1')
      .replace('Control', 'Ctrl');
  return (key: LiteCopyKey) =>
    liteTranslate(locale, key)
      .replaceAll('{quota}', String(config.quota))
      .replaceAll('{minutes}', String(config.deadlineSeconds / 60))
      .replaceAll('{extractSeconds}', String(config.extractionSeconds))
      .replaceAll('{hideSeconds}', String(config.hideSeconds))
      .replaceAll(
        '{move}',
        (['forward', 'left', 'back', 'right'] as const).map(keyLabel).join(' / '),
      )
      .replaceAll('{interact}', keyLabel('interact'))
      .replaceAll('{light}', keyLabel('use'))
      .replaceAll('{drop}', keyLabel('drop'))
      .replaceAll('{sprint}', keyLabel('sprint'))
      .replaceAll('{crouch}', keyLabel('crouch'));
}

function FieldGuide({ t }: { t(key: LiteCopyKey): string }) {
  return (
    <section className="lite-how-to" aria-label={t('howToPlay')}>
      <h3>{t('howToPlay')}</h3>
      <p>{t('guideGoal')}</p>
      <ol>
        <li>
          <strong>{t('guideLookTitle')}</strong>
          <span>{t('guideLook')}</span>
        </li>
        <li>
          <strong>{t('guideLootTitle')}</strong>
          <span>{t('guideLoot')}</span>
        </li>
        <li>
          <strong>{t('guideLeaveTitle')}</strong>
          <span>{t('guideLeave')}</span>
        </li>
      </ol>
      <p className="lite-guide-warning">{t('guideSurvive')}</p>
      <p className="lite-guide-touch">{t('guideTouch')}</p>
    </section>
  );
}
function clock(seconds: number): string {
  const n = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
}

function TouchButton({
  session,
  action,
  label,
  disabled,
  edge = false,
}: {
  session: LiteSessionController;
  action: InputAction;
  label: string;
  disabled: boolean;
  edge?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={(event) => {
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        session.input.focus();
        if (edge) session.input.command(action as 'interact' | 'use' | 'drop');
        else session.input.touch(event.pointerId, action);
      }}
      onPointerUp={(event) => session.input.release(event.pointerId)}
      onPointerCancel={(event) => session.input.release(event.pointerId)}
      onLostPointerCapture={(event) => session.input.release(event.pointerId)}
      onClick={(event) => {
        if (event.detail === 0) {
          if (edge) session.input.command(action as 'interact' | 'use' | 'drop');
          else if (action === 'jump') session.input.command('jump');
          session.input.focus();
        }
      }}
    >
      {label}
    </button>
  );
}
function LiveRun({
  session,
  onReplay,
  onPrepare,
  onFailure,
}: {
  session: LiteSessionController;
  onReplay(): void;
  onPrepare(): void;
  onFailure(): void;
}) {
  useInputPreferences(session.input);
  const snapshot = useStore(session.store);
  const locale = useUiStore((s) => s.locale),
    bindings = useUiStore((s) => s.bindings);
  const fov = useUiStore((s) => s.fieldOfView),
    sensitivity = useUiStore((s) => s.sensitivity),
    reduced = useUiStore((s) => s.reducedMotion),
    captions = useUiStore((s) => s.captions);
  const setPreferences = useUiStore((s) => s.setPreferences),
    setLocale = useUiStore((s) => s.setLocale);
  const t = useCopy(session.config);
  const lifecycle = useStore(session.lifecycle.store, (s) => s.state);
  const paused = lifecycle === 'PAUSED';
  useEffect(() => {
    if (lifecycle === 'ERROR') onFailure();
  }, [lifecycle, onFailure]);
  const setPaused = (value: boolean) => session.setPaused(value);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (lifecycle === 'RESULT' || lifecycle === 'ERROR' || lifecycle === 'DISPOSED') return;
    const key = (event: KeyboardEvent) => {
      if (
        event.code === 'Escape' &&
        !event.repeat &&
        !event.defaultPrevented &&
        !document.querySelector('dialog[open]')
      ) {
        event.preventDefault();
        session.setPaused(session.lifecycle.store.getState().state !== 'PAUSED');
      }
    };
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('keydown', key);
    };
  }, [session, lifecycle]);
  useEffect(() => {
    if (paused || leaving || snapshot.phase === 'Results') return;
    // Run after dialog cleanup restores its previous focus, so keyboard/gamepad resume on the canvas.
    const frame = requestAnimationFrame(() => session.input.focus());
    return () => cancelAnimationFrame(frame);
  }, [session, paused, leaving, snapshot.phase]);
  useEffect(() => {
    if (snapshot.result) session.dispose();
  }, [session, snapshot.result]);
  if (lifecycle === 'ERROR' || (lifecycle === 'DISPOSED' && !snapshot.result)) return null;
  if (snapshot.result) {
    const result = snapshot.result;
    return (
      <main
        className="lite-shell lite-results"
        data-outcome={result.outcome}
        aria-labelledby="lite-result-title"
      >
        <div className="lite-result-emblem" aria-hidden="true">
          {['Success', 'Withdrawn'].includes(result.outcome) ? '✓' : '×'}
        </div>
        <p className="dh-eyebrow">{t('results')}</p>
        <h1 id="lite-result-title">{t(result.outcome)}</h1>
        <p>
          {t(
            result.outcome === 'Success'
              ? 'resultSuccess'
              : result.outcome === 'Withdrawn'
                ? 'resultWithdrawn'
                : 'resultLost',
          )}
        </p>
        <dl className="lite-summary">
          <div>
            <dt>{t('recovered')}</dt>
            <dd data-testid="lite-result-value">
              {result.value} / {result.quota}
            </dd>
          </div>
          <div>
            <dt>{t('elapsed')}</dt>
            <dd>{clock(result.elapsed)}</dd>
          </div>
          <div>
            <dt>{t('seed')}</dt>
            <dd>{result.seed}</dd>
          </div>
        </dl>
        <ul>
          {result.items.map((item) => (
            <li key={item.id}>
              {liteArtifactName(locale, item.definitionId)} · {item.value}
            </li>
          ))}
        </ul>
        <p>{t('scope')}</p>
        <div className="dh-actions">
          <GameButton variant="primary" onClick={onReplay}>
            {t('replay')}
          </GameButton>
          <GameButton onClick={onPrepare}>{t('newRun')}</GameButton>
        </div>
      </main>
    );
  }
  const prompt = snapshot.prompt;
  const interactLabel = prompt ? t(prompt.disabled ?? prompt.action) : t('noTarget');
  return (
    <main
      className="lite-play"
      data-testid="lite-run"
      data-phase={snapshot.phase}
      data-session-state={lifecycle}
      data-player-state={snapshot.playerState}
      data-position={snapshot.position}
      data-yaw={snapshot.yaw}
      data-pitch={snapshot.pitch}
      data-threat={snapshot.enemy}
      aria-label={t('title')}
    >
      <div className="lite-viewport">
        <CanvasBoundary onFailure={onFailure}>
          <Suspense
            fallback={
              <p className="lite-loading" role="status">
                {t('loading')}
              </p>
            }
          >
            <LiteScene
              {...session.render}
              onFrame={session.tick}
              onReady={session.attach}
              onFailure={onFailure}
              paused={paused}
              fieldOfView={fov}
              label={t('view')}
              signs={{
                archive: t('archiveSign'),
                west: t('westSign'),
                east: t('eastSign'),
                exit: t('exitSign'),
              }}
            />
          </Suspense>
        </CanvasBoundary>
      </div>
      <header className="lite-top">
        <div>
          <span className="dh-eyebrow">{t('stationLabel')}</span>
          <strong>{t('location')}</strong>
        </div>
        <div className="lite-clock">
          <span>{t('time')}</span>
          <strong data-testid="lite-timer">{clock(snapshot.remaining)}</strong>
        </div>
        <div className="dh-actions">
          <button type="button" onClick={() => setPaused(true)}>
            {t('howToPlay')}
          </button>
          <button
            type="button"
            aria-pressed={session.audioRunning}
            title={t(session.audioRunning ? 'muteAudio' : 'enableAudio')}
            onClick={() => {
              session.toggleAudio();
              session.input.focus();
            }}
          >
            <span className="lite-button-label">
              {t(session.audioRunning ? 'muteAudio' : 'enableAudio')}
            </span>
            <span className="lite-button-icon">
              <Icon name="sound" />
            </span>
          </button>
          <button type="button" onClick={() => setPaused(true)}>
            <span className="lite-button-label">
              {t('pause')} / {t('settings')}
            </span>
            <span className="lite-button-icon">
              <Icon name="pause" />
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setPaused(true);
              setLeaving(true);
            }}
          >
            <span className="lite-button-label">{t('leave')}</span>
            <span className="lite-button-icon">
              <Icon name="close" />
            </span>
          </button>
        </div>
      </header>
      <section
        className={`lite-objective ${snapshot.value >= session.config.quota ? 'is-complete' : ''}`}
        aria-label={t('contract')}
      >
        <span className="dh-eyebrow">{t('contract')}</span>
        <strong>
          {t(snapshot.value >= session.config.quota ? 'objectiveReady' : 'objectiveExplore')}
        </strong>
        <progress
          aria-label={t('quota')}
          max={session.config.quota}
          value={Math.min(snapshot.value, session.config.quota)}
        />
        <span>
          {t('secured')}{' '}
          <b data-testid="lite-value">
            {snapshot.value} / {session.config.quota}
          </b>
        </span>
        <p className="lite-next-action" role="status" data-testid="lite-guidance">
          {t(liteGuidance(snapshot, session.config.quota))}
        </p>
      </section>
      <section className="lite-vitals" aria-label={t('health')}>
        <label>
          {t('health')} <meter min={0} max={session.config.health} value={snapshot.health} />
          <output data-testid="lite-health">{Math.ceil(snapshot.health)}</output>
        </label>
        <label>
          {t('stamina')} <meter min={0} max={session.maxStamina} value={snapshot.stamina} />
        </label>
        <label>
          {t('battery')} <meter min={0} max={100} value={snapshot.battery} />
          <output>{Math.ceil(snapshot.battery)}%</output>
        </label>
      </section>
      <p
        className={`lite-threat ${['Alert', 'Chase', 'Interact'].includes(snapshot.enemy) ? 'lite-danger' : ''}`}
        role="status"
      >
        {t(`enemy${snapshot.enemy}`)}
      </p>
      <div className="lite-reticle" aria-hidden="true">
        +
      </div>
      <div className="lite-context">
        <p>
          {interactLabel} {prompt && <kbd>{bindings.interact[0]?.replace('Key', '')}</kbd>}
        </p>
        {snapshot.pickup > 0 && (
          <label>
            {t('pickupProgress')}
            <progress max={1} value={snapshot.pickup} />
          </label>
        )}
        {snapshot.phase === 'Extracting' && (
          <label>
            {t('extractionProgress')}
            <progress max={1} value={snapshot.extraction} />
          </label>
        )}
        {snapshot.hidden && (
          <p>
            {t('breath')}: {Math.ceil(snapshot.hideRemaining)}
          </p>
        )}
        {captions && (
          <p className="lite-caption" role="status">
            {t(snapshot.notice)}
          </p>
        )}
        {snapshot.earlyConfirmation && (
          <section className="lite-confirm" aria-label={t('confirmEarly')}>
            <p>{t('confirmEarly')}</p>
            <div className="dh-actions">
              <GameButton
                variant="primary"
                disabled={paused}
                onClick={() => session.confirmEarly(true)}
              >
                {t('confirm')}
              </GameButton>
              <GameButton disabled={paused} onClick={() => session.confirmEarly(false)}>
                {t('continue')}
              </GameButton>
            </div>
          </section>
        )}
      </div>
      <aside className="lite-bag" aria-label={t('bag')}>
        <details>
          <summary>
            {t('bag')} · {snapshot.bag.length}/{session.config.kits[session.kit].slots} ·{' '}
            {snapshot.weight.toFixed(1)}/{session.config.kits[session.kit].maxWeight} kg
          </summary>
          {snapshot.bag.length === 0 ? (
            <p>{t('empty')}</p>
          ) : (
            <ul>
              {snapshot.bag.map((item) => (
                <li key={item.id}>
                  <span>
                    {liteArtifactName(locale, item.definitionId)} · {item.value} · {item.weight} kg
                  </span>
                  <button
                    type="button"
                    disabled={paused || snapshot.hidden || snapshot.phase === 'Extracting'}
                    onClick={() => session.drop(item.id)}
                    aria-label={`${t('drop')} ${liteArtifactName(locale, item.definitionId)}`}
                  >
                    {t('drop')}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p>{t('bagHelp')}</p>
        </details>
      </aside>
      <ol className="lite-loadout" aria-hidden="true">
        {Array.from({ length: session.config.kits[session.kit].slots }, (_, index) => {
          const item = snapshot.bag[index];
          return (
            <li key={index} className={item ? 'is-occupied' : ''}>
              <span>{String(index + 1).padStart(2, '0')}</span>
              {item ? (
                <strong>{liteArtifactName(locale, item.definitionId)}</strong>
              ) : (
                <small>—</small>
              )}
            </li>
          );
        })}
      </ol>
      <p className="lite-keyboard-hint">{t('keyboardHelp')}</p>
      <footer className="lite-controls">
        <div className="lite-move">
          <VirtualJoystick
            input={session.input}
            label={t('joystick')}
            disabled={paused || snapshot.hidden}
          />
          <div className="lite-dpad">
            {(['forward', 'left', 'back', 'right'] as const).map((action) => (
              <TouchButton
                key={action}
                session={session}
                action={action}
                label={t(action)}
                disabled={paused || snapshot.hidden}
              />
            ))}
          </div>
        </div>
        <div className="lite-actions">
          <TouchButton
            session={session}
            action="sprint"
            label={t('sprint')}
            disabled={paused || snapshot.hidden}
          />
          <TouchButton
            session={session}
            action="crouch"
            label={t('crouch')}
            disabled={paused || snapshot.hidden}
          />
          <TouchButton
            session={session}
            action="jump"
            label={t('jump')}
            disabled={paused || snapshot.hidden}
          />
          <TouchButton
            session={session}
            action="use"
            edge
            label={`${t('light')} ${snapshot.flashlight ? '●' : '○'}`}
            disabled={paused || snapshot.hidden}
          />
          <TouchButton
            session={session}
            action="interact"
            edge
            label={prompt ? t(prompt.action) : t('pickup')}
            disabled={paused || !prompt || !!prompt.disabled || snapshot.earlyConfirmation}
          />
        </div>
      </footer>
      <GameModal
        open={paused && !leaving}
        title={t('paused')}
        closeLabel={t('close')}
        onClose={() => {
          setPaused(false);
          session.input.focus();
        }}
      >
        <FieldGuide t={t} />
        <div className="lite-settings">
          <label>
            {t('language')}
            <select
              value={locale}
              onChange={(event) => setLocale(event.target.value === 'en' ? 'en' : 'vi')}
            >
              <option value="vi">Tiếng Việt</option>
              <option value="en">English</option>
            </select>
          </label>
          <label>
            {t('sensitivity')}
            <input
              type="range"
              min={0.2}
              max={2}
              step={0.1}
              value={sensitivity}
              onChange={(event) => setPreferences({ sensitivity: Number(event.target.value) })}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={reduced}
              onChange={(event) => setPreferences({ reducedMotion: event.target.checked })}
            />
            {t('reducedMotion')}
          </label>
          <label>
            <input
              type="checkbox"
              checked={captions}
              onChange={(event) => setPreferences({ captions: event.target.checked })}
            />
            {t('captions')}
          </label>
          <AudioMixer />
          <p>{t('controls')}</p>
          <GameButton
            variant="primary"
            onClick={() => {
              setPaused(false);
              session.input.focus();
            }}
          >
            {t('resume')}
          </GameButton>
          <GameButton onClick={() => setLeaving(true)}>{t('leave')}</GameButton>
        </div>
      </GameModal>
      <GameModal
        open={leaving}
        title={t('leaveTitle')}
        closeLabel={t('close')}
        onClose={() => setLeaving(false)}
      >
        <p>{t('leaveHelp')}</p>
        <div className="dh-actions">
          <GameButton onClick={() => setLeaving(false)}>{t('resume')}</GameButton>
          <GameButton
            variant="danger"
            onClick={() => {
              setLeaving(false);
              session.abandon();
            }}
          >
            {t('abandon')}
          </GameButton>
        </div>
      </GameModal>
    </main>
  );
}

export default function LiteGame({ onExit }: { onExit(): void }) {
  const t = useCopy(),
    locale = useUiStore((s) => s.locale),
    setLocale = useUiStore((s) => s.setLocale);
  const [seed, setSeed] = useState('ca-13'),
    [kit, setKit] = useState<LiteKit>('carrier');
  const [attempt, setAttempt] = useState(0),
    [playing, setPlaying] = useState(false),
    [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState<{ session: LiteSessionController; attempt: number } | null>(
    null,
  );
  const fail = useCallback(() => {
    loaded?.session.fail();
    setFailed(true);
  }, [loaded]);
  useEffect(() => {
    if (!playing) return;
    const abort = new AbortController();
    let current: LiteSession | undefined;
    void LiteSession.load(seed.trim(), kit, abort.signal)
      .then((session) => {
        if (abort.signal.aborted) {
          session.dispose();
          return;
        }
        current = session;
        setLoaded({ session, attempt });
      })
      .catch(() => {
        if (!abort.signal.aborted) setFailed(true);
      });
    return () => {
      abort.abort();
      current?.dispose();
    };
  }, [playing, seed, kit, attempt]);
  useEffect(() => {
    if (failed) loaded?.session.fail();
  }, [failed, loaded]);
  if (!playing)
    return (
      <main className="lite-lobby" aria-labelledby="lite-title">
        <div className="lite-lobby-scene" aria-hidden="true">
          <CanvasBoundary onFailure={() => undefined}>
            <Suspense fallback={null}>
              <ArchivePreview
                labels={{
                  archive: t('archiveSign'),
                  west: t('westSign'),
                  east: t('eastSign'),
                  exit: t('exitSign'),
                }}
              />
            </Suspense>
          </CanvasBoundary>
        </div>
        <header className="lite-lobby-top">
          <span className="lite-station-seal" aria-hidden="true">
            13
          </span>
          <span className="dh-eyebrow">{t('stationLabel')}</span>
          <label>
            <span className="sr-only">{t('language')}</span>
            <select
              value={locale}
              onChange={(event) => setLocale(event.target.value === 'en' ? 'en' : 'vi')}
            >
              <option value="vi">VI</option>
              <option value="en">EN</option>
            </select>
          </label>
        </header>
        <section className="lite-lobby-brand">
          <p className="dh-eyebrow">{t('tagline')}</p>
          <h1 id="lite-title">{t('title')}</h1>
          <p className="lite-lobby-tagline">{t('atmosphere')}</p>
          <div className="lite-location-stamp">
            <span>01</span>
            <div>
              <small>{t('expedition')}</small>
              <strong>{t('location')}</strong>
            </div>
          </div>
          <FieldGuide t={t} />
        </section>
        <form
          className="lite-preparation"
          onSubmit={(event) => {
            event.preventDefault();
            setFailed(false);
            setAttempt((value) => value + 1);
            setPlaying(true);
          }}
        >
          <p className="dh-eyebrow">{t('missionType')}</p>
          <h2>{t('prepare')}</h2>
          <p className="lite-mission-hook">{t('objective')}</p>
          <div className="lite-mission-meta">
            <span>{t('solo')}</span>
            <span>{t('duration')}</span>
          </div>
          <ol className="lite-mission-steps">
            <li>
              <span>01</span>
              {t('objectiveCollect')}
            </li>
            <li>
              <span>02</span>
              {t('objectiveReturn')}
            </li>
          </ol>
          <fieldset>
            <legend>{t('kit')}</legend>
            {(['carrier', 'quiet'] as const).map((id) => (
              <label className={`lite-kit ${kit === id ? 'is-selected' : ''}`} key={id}>
                <input
                  type="radio"
                  name="lite-kit"
                  value={id}
                  checked={kit === id}
                  onChange={() => setKit(id)}
                />
                <strong>{t(id)}</strong>
                <span>
                  {liteConfig.kits[id].slots} {t('slots')} · {liteConfig.kits[id].maxWeight} kg
                </span>
                <small>{t(id === 'carrier' ? 'carrierHint' : 'quietHint')}</small>
              </label>
            ))}
          </fieldset>
          <div className="lite-seed">
            <label>
              {t('seed')}
              <input
                value={seed}
                maxLength={64}
                required
                onChange={(event) => setSeed(event.target.value)}
              />
            </label>
            <GameButton type="button" onClick={() => setSeed(crypto.randomUUID().slice(0, 8))}>
              {t('random')}
            </GameButton>
          </div>
          <details className="lite-field-guide">
            <summary>{t('details')}</summary>
            <p>{t('brief')}</p>
            <p>{t('exploreHelp')}</p>
            <p>{t('hideHelp')}</p>
            <p>{t('controls')}</p>
            <p>{t('bagHelp')}</p>
          </details>
          <GameButton
            className="lite-launch"
            type="submit"
            variant="primary"
            disabled={!seed.trim()}
          >
            {t('start')} <span aria-hidden="true">↗</span>
          </GameButton>
          <GameButton className="lite-back" type="button" onClick={onExit}>
            {t('station')}
          </GameButton>
          <small className="lite-prototype-note">{t('scope')}</small>
        </form>
        <footer className="lite-lobby-bottom">
          <div>
            <span className="dh-eyebrow">{t('fieldNotes')}</span>
            <p>{t('fieldTip')}</p>
          </div>
          <span>{t('prototype')}</span>
        </footer>
      </main>
    );
  if (failed)
    return (
      <main className="lite-shell" role="alert">
        <h1>{t('error')}</h1>
        <div className="dh-actions">
          <GameButton
            onClick={() => {
              setFailed(false);
              setAttempt((value) => value + 1);
            }}
          >
            {t('retry')}
          </GameButton>
          <GameButton
            onClick={() => {
              setPlaying(false);
              setFailed(false);
            }}
          >
            {t('newRun')}
          </GameButton>
        </div>
      </main>
    );
  if (loaded?.attempt === attempt)
    return (
      <LiveRun
        key={attempt}
        session={loaded.session}
        onFailure={fail}
        onReplay={() => setAttempt((value) => value + 1)}
        onPrepare={() => setPlaying(false)}
      />
    );
  return (
    <main className="lite-shell" role="status">
      <h1>{t('loading')}</h1>
      <GameButton onClick={() => setPlaying(false)}>{t('cancel')}</GameButton>
    </main>
  );
}
