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
import { GameButton, GameModal } from '@da-hanh/ui';
import { liteConfig } from '@da-hanh/content';
import type { LiteKit } from '@da-hanh/shared';
import { LiteSession } from '../runtime/LiteSession';
import { liteArtifactName, liteTranslate, type LiteCopyKey } from '../i18n/lite';
import { useUiStore } from '../ui/store';
import { AudioMixer } from '../ui/AudioMixer';
import { VirtualJoystick } from './VirtualJoystick';
import { useInputPreferences } from './useInputPreferences';
import type { InputAction } from '../input/InputManager';
import './lite.css';

const LiteScene = lazy(() => import('../rendering/LiteScene'));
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
function useCopy() {
  const locale = useUiStore((s) => s.locale);
  return (key: LiteCopyKey) =>
    liteTranslate(locale, key)
      .replaceAll('{quota}', String(liteConfig.quota))
      .replaceAll('{minutes}', String(liteConfig.deadlineSeconds / 60))
      .replaceAll('{extractSeconds}', String(liteConfig.extractionSeconds))
      .replaceAll('{hideSeconds}', String(liteConfig.hideSeconds));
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
  session: LiteSession;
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
  session: LiteSession;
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
  const t = useCopy();
  const [paused, setPaused] = useState(false),
    [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const blur = () => setPaused(true);
    const visibility = () => {
      if (document.hidden) setPaused(true);
    };
    const key = (event: KeyboardEvent) => {
      if (
        event.code === 'Escape' &&
        !event.defaultPrevented &&
        !document.querySelector('dialog[open]')
      ) {
        event.preventDefault();
        setPaused((value) => !value);
      }
    };
    window.addEventListener('blur', blur);
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('blur', blur);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('keydown', key);
    };
  }, []);
  useEffect(() => {
    session.setPaused(paused || snapshot.phase === 'Results');
  }, [session, paused, snapshot.phase]);
  useEffect(() => {
    if (paused || leaving || snapshot.phase === 'Results') return;
    // Run after dialog cleanup restores its previous focus, so keyboard/gamepad resume on the canvas.
    const frame = requestAnimationFrame(() => session.input.focus());
    return () => cancelAnimationFrame(frame);
  }, [session, paused, leaving, snapshot.phase]);
  useEffect(() => {
    if (snapshot.result) session.dispose();
  }, [session, snapshot.result]);
  if (snapshot.result) {
    const result = snapshot.result;
    return (
      <main className="lite-shell lite-results" aria-labelledby="lite-result-title">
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
      data-position={snapshot.position}
      data-yaw={snapshot.yaw}
      data-pitch={snapshot.pitch}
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
              registry={session.registry}
              motor={session.motor}
              input={session.input.state}
              run={session.run}
              previousGhost={session.previousGhost}
              eyeOffset={() => session.eyeOffset}
              clipCamera={session.physics.clipCamera}
              onFrame={session.tick}
              onReady={session.attach}
              onFailure={onFailure}
              paused={paused}
              fieldOfView={fov}
              label={t('view')}
            />
          </Suspense>
        </CanvasBoundary>
      </div>
      <header className="lite-top">
        <div>
          <span className="dh-eyebrow">{t('subtitle')}</span>
          <strong>{session.run.seed}</strong>
        </div>
        <div className="dh-actions">
          <button
            type="button"
            onClick={() => {
              if (session.audio.running) session.audio.pause();
              else void session.audio.unlock();
              session.input.focus();
            }}
          >
            {t(session.audio.running ? 'muteAudio' : 'enableAudio')}
          </button>
          <button type="button" onClick={() => setPaused(true)}>
            {t('pause')} / {t('settings')}
          </button>
          <button
            type="button"
            onClick={() => {
              setPaused(true);
              setLeaving(true);
            }}
          >
            {t('leave')}
          </button>
        </div>
      </header>
      <section className="lite-vitals" aria-label={t('health')}>
        <label>
          {t('health')} <meter min={0} max={liteConfig.health} value={snapshot.health} />
          <output data-testid="lite-health">{Math.ceil(snapshot.health)}</output>
        </label>
        <label>
          {t('stamina')}{' '}
          <meter min={0} max={session.motor.config.maxStamina} value={snapshot.stamina} />
        </label>
        <label>
          {t('battery')} <meter min={0} max={100} value={snapshot.battery} />
          <output>{Math.ceil(snapshot.battery)}%</output>
        </label>
        <div>
          {t('quota')}{' '}
          <strong data-testid="lite-value">
            {snapshot.value} / {liteConfig.quota}
          </strong>
        </div>
        <div>
          {t('time')} <strong>{clock(snapshot.remaining)}</strong>
        </div>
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
            {t('bag')} · {snapshot.bag.length}/{liteConfig.kits[session.run.kit].slots} ·{' '}
            {snapshot.weight.toFixed(1)}/{liteConfig.kits[session.run.kit].maxWeight} kg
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
  const [loaded, setLoaded] = useState<{ session: LiteSession; attempt: number } | null>(null);
  const fail = useCallback(() => setFailed(true), []);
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
    if (failed) loaded?.session.dispose();
  }, [failed, loaded]);
  if (!playing)
    return (
      <main className="lite-shell" aria-labelledby="lite-title">
        <p className="dh-eyebrow">{t('subtitle')}</p>
        <h1 id="lite-title">{t('title')}</h1>
        <p>{t('scope')}</p>
        <form
          className="lite-preparation"
          onSubmit={(event) => {
            event.preventDefault();
            setFailed(false);
            setAttempt((value) => value + 1);
            setPlaying(true);
          }}
        >
          <h2>{t('prepare')}</h2>
          <p>{t('brief')}</p>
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
          <fieldset>
            <legend>{t('kit')}</legend>
            {(['carrier', 'quiet'] as const).map((id) => (
              <label className="lite-kit" key={id}>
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
          <div className="lite-brief">
            <p>{t('exploreHelp')}</p>
            <p>{t('hideHelp')}</p>
            <p>{t('controls')}</p>
            <p>{t('bagHelp')}</p>
          </div>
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
          <div className="dh-actions">
            <GameButton type="submit" variant="primary" disabled={!seed.trim()}>
              {t('start')}
            </GameButton>
            <GameButton type="button" onClick={onExit}>
              {t('station')}
            </GameButton>
          </div>
        </form>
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
