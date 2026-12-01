import { Component, useCallback, useEffect, useState, type PropsWithChildren } from 'react';
import { useStore } from 'zustand';
import { prototypeDefinition } from '@da-hanh/content';
import { GameButton } from '@da-hanh/ui';
import { SceneManager } from '@/runtime/SceneManager';
import { GameCanvas } from '@/rendering/GameCanvas';
import { DebugOverlay } from '@/ui/DebugOverlay';
import { translate } from '@/i18n';
import { useUiStore } from '@/ui/store';
import './prototype.css';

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
function Session({
  session,
  onRestart,
  onExit,
  onFailure,
}: {
  session: SceneManager;
  onRestart(): void;
  onExit(): void;
  onFailure(): void;
}) {
  const locale = useUiStore((state) => state.locale);
  const reducedMotion = useUiStore((state) => state.reducedMotion);
  const captions = useUiStore((state) => state.captions);
  const snapshot = useStore(session.store);
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  const [paused, setPaused] = useState(false);
  const [debug, setDebug] = useState(false);
  const [quality, setQuality] = useState<'low' | 'high'>('high');
  const [audio, setAudio] = useState(false);
  const [lockDenied, setLockDenied] = useState(false);
  const [systemReduced, setSystemReduced] = useState(false);
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setSystemReduced(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    const visibility = () => {
      if (document.hidden) setPaused(true);
    };
    const blur = () => setPaused(true);
    const key = (event: KeyboardEvent) => {
      if (event.code === 'Escape') {
        event.preventDefault();
        setPaused((value) => !value);
      }
      if (event.code === 'Backquote' && !event.repeat) setDebug((value) => !value);
    };
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('blur', blur);
    window.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('blur', blur);
      window.removeEventListener('keydown', key);
    };
  }, []);
  useEffect(() => {
    session.setPaused(paused || snapshot.completed);
    if (!paused && !snapshot.completed && audio) void session.audio.unlock();
  }, [session, paused, audio, snapshot.completed]);
  const targetKey =
    snapshot.target === 'door'
      ? 'engineDoor'
      : snapshot.target === 'pickup'
        ? 'enginePickup'
        : snapshot.target === 'end'
          ? 'engineEnd'
          : 'engineAim';
  const eventKey =
    snapshot.event === 'door'
      ? 'engineDoorCue'
      : snapshot.event === 'pickup'
        ? 'enginePickupCue'
        : snapshot.event === 'blocked'
          ? 'engineBlocked'
          : snapshot.event === 'finish'
            ? 'engineComplete'
            : 'engineQuiet';
  return (
    <div className="engine-session">
      <CanvasBoundary onFailure={onFailure}>
        <GameCanvas
          registry={session.simulation.registry}
          config={prototypeDefinition}
          assets={session.assets}
          fallbackMessage={t('engineLoadError')}
          debug={debug}
          reducedMotion={reducedMotion || systemReduced}
          quality={quality}
          onReady={session.attach}
          onFrame={session.tick}
          getDebug={session.debug}
          onFailure={onFailure}
        />
      </CanvasBoundary>
      <header className="engine-top">
        <div>
          <p className="dh-eyebrow">{t('station')} 13 / M0</p>
          <h1>{t('engineTitle')}</h1>
        </div>
        <div className="dh-actions">
          <GameButton aria-pressed={debug} onClick={() => setDebug((value) => !value)}>
            {t('engineDebug')}
          </GameButton>
          <GameButton onClick={() => setPaused((value) => !value)}>
            {t(paused ? 'engineResume' : 'pause')}
          </GameButton>
          <GameButton onClick={onExit}>{t('returnStation')}</GameButton>
        </div>
      </header>
      {debug && <DebugOverlay locale={locale} metrics={snapshot} />}
      <div className="engine-reticle" aria-hidden="true">
        +
      </div>
      <div className="engine-objective" aria-live="polite">
        {t(
          snapshot.completed
            ? 'engineComplete'
            : snapshot.collected
              ? 'engineFindEnd'
              : 'engineFindItem',
        )}
      </div>
      {paused || snapshot.completed ? (
        <section className="engine-pause" aria-label={t('pause')}>
          <h2>{t(snapshot.completed ? 'engineComplete' : 'pause')}</h2>
          <p>{t('engineScope')}</p>
          <div className="dh-actions">
            {!snapshot.completed && (
              <GameButton
                variant="primary"
                onClick={() => {
                  setPaused(false);
                  session.input.focus();
                }}
              >
                {t('engineResume')}
              </GameButton>
            )}
            <GameButton onClick={onRestart}>{t('engineRestart')}</GameButton>
          </div>
        </section>
      ) : null}
      <footer className="engine-bottom">
        <div className="engine-instructions">
          <p>{t('engineControls')}</p>
          <p>{t('engineScope')}</p>
        </div>
        <div className="engine-settings">
          <label>
            {t('engineQuality')}
            <select
              value={quality}
              onChange={(event) => setQuality(event.target.value === 'low' ? 'low' : 'high')}
            >
              <option value="high">{t('engineHigh')}</option>
              <option value="low">{t('engineLow')}</option>
            </select>
          </label>
          <label>
            {t('engineSensitivity')}
            <input
              aria-label={t('engineSensitivity')}
              type="range"
              min=".2"
              max="2"
              step=".1"
              defaultValue="1"
              onChange={(event) => {
                session.input.setSensitivity(Number(event.target.value));
              }}
            />
          </label>
          <label>
            {t('engineVolume')}
            <input
              aria-label={t('engineVolume')}
              type="range"
              min="0"
              max="1"
              step=".05"
              defaultValue=".25"
              onChange={(event) => {
                session.audio.setVolume(Number(event.target.value));
              }}
            />
          </label>
          <GameButton
            aria-pressed={audio}
            onClick={() => {
              if (audio) {
                session.audio.pause();
                setAudio(false);
              } else void session.audio.unlock().then(setAudio);
            }}
          >
            {t(audio ? 'engineMute' : 'engineSound')}
          </GameButton>
          <GameButton
            onClick={() => {
              void session.input.lock().then((ok) => setLockDenied(!ok));
            }}
          >
            {t('engineLock')}
          </GameButton>
        </div>
        {lockDenied && <p role="status">{t('engineDrag')}</p>}
        {captions && (
          <p className="engine-caption" role="status">
            {t(eventKey)}
          </p>
        )}
        <div className="engine-controls">
          <div className="engine-dpad" aria-label={t('engineMove')}>
            {(['forward', 'left', 'back', 'right'] as const).map((action, index) => (
              <button
                key={action}
                className={`engine-${action}`}
                aria-label={t(
                  (
                    {
                      forward: 'engineForward',
                      left: 'engineLeft',
                      back: 'engineBack',
                      right: 'engineRight',
                    } as const
                  )[action],
                )}
                onPointerDown={(event) => {
                  event.preventDefault();
                  event.currentTarget.setPointerCapture(event.pointerId);
                  session.input.touch(event.pointerId, action);
                }}
                onPointerUp={(event) => session.input.release(event.pointerId)}
                onPointerCancel={(event) => session.input.release(event.pointerId)}
                onLostPointerCapture={(event) => session.input.release(event.pointerId)}
              >
                {['↑', '←', '↓', '→'][index]}
              </button>
            ))}
          </div>
          <GameButton
            variant="primary"
            disabled={!snapshot.target || paused || snapshot.completed}
            onClick={() => session.input.interact()}
          >
            {t(targetKey)} <kbd>E</kbd>
          </GameButton>
        </div>
      </footer>
    </div>
  );
}
export default function PrototypeGame({ onExit }: { onExit(): void }) {
  const locale = useUiStore((state) => state.locale);
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<{ attempt: number; session: SceneManager } | null>(null);
  const [progress, setProgress] = useState(0);
  const [failed, setFailed] = useState(false);
  const fail = useCallback(() => setFailed(true), []);
  const restart = () => {
    setFailed(false);
    setProgress(0);
    setAttempt((value) => value + 1);
  };
  useEffect(() => {
    const controller = new AbortController();
    let current: SceneManager | undefined;
    void SceneManager.load(
      (completed, total) => {
        if (!controller.signal.aborted) setProgress((completed / total) * 100);
      },
      () => undefined,
      controller.signal,
    )
      .then((session) => {
        if (controller.signal.aborted) {
          session.dispose();
          return;
        }
        current = session;
        setLoaded({ attempt, session });
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => {
      controller.abort();
      current?.dispose();
    };
  }, [attempt]);
  useEffect(() => {
    if (failed) loaded?.session.dispose();
  }, [failed, loaded]);
  return (
    <main className="engine-shell">
      {failed ? (
        <section className="engine-load" role="alert">
          <h1>{t('engineLoadError')}</h1>
          <p>{t('engineLoadAdvice')}</p>
          <div className="dh-actions">
            <GameButton onClick={restart}>{t('engineRetry')}</GameButton>
            <GameButton onClick={onExit}>{t('returnStation')}</GameButton>
          </div>
        </section>
      ) : loaded?.attempt === attempt ? (
        <Session
          key={attempt}
          session={loaded.session}
          onRestart={restart}
          onExit={onExit}
          onFailure={fail}
        />
      ) : (
        <section className="engine-load">
          <h1>{t('engineLoading')}</h1>
          <progress max={100} value={progress} aria-label={t('engineLoading')} />
          <p>{progress.toFixed(0)}%</p>
          <GameButton onClick={onExit}>{t('cancel')}</GameButton>
        </section>
      )}
    </main>
  );
}
