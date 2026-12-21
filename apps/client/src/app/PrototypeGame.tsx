import { parseVisualQuality, qualityLevels } from '../config/visual';
import { useInputPreferences } from './useInputPreferences';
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
import { artifactRegistry } from '../runtime/ArtifactSession';
import { ArtifactPanel } from './ArtifactPanel';
import './artifacts.css';
import { VirtualJoystick } from './VirtualJoystick';
import { defaultBindings, type InputAction } from '../input/InputManager';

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
  useInputPreferences(session.input);
  const locale = useUiStore((state) => state.locale);
  const reducedMotion = useUiStore((state) => state.reducedMotion);
  const captions = useUiStore((state) => state.captions);
  const snapshot = useStore(session.store);
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  const lifecycle = useStore(session.lifecycle.store, (s) => s.state);
  const paused = lifecycle === 'PAUSED';
  useEffect(() => {
    if (lifecycle === 'ERROR') onFailure();
  }, [lifecycle, onFailure]);
  const setPaused = (value: boolean | ((paused: boolean) => boolean)) =>
    session.setPaused(
      typeof value === 'function'
        ? value(session.lifecycle.store.getState().state === 'PAUSED')
        : value,
    );
  const [debug, setDebug] = useState(false);
  const fieldOfView = useUiStore((s) => s.fieldOfView);
  const quality = useUiStore((s) => s.quality);
  const sensitivity = useUiStore((s) => s.sensitivity);
  const setVisualPreferences = useUiStore((s) => s.setPreferences);
  const setQuality = (quality: ReturnType<typeof parseVisualQuality>) =>
    setVisualPreferences({ quality });
  const [lockDenied, setLockDenied] = useState(false);
  const [systemReduced, setSystemReduced] = useState(false);
  const [thirdPerson, setThirdPerson] = useState(false);
  const [bobbing, setBobbing] = useState(false);
  const bindings = useUiStore((s) => s.bindings);
  const [bindingError, setBindingError] = useState(false);
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setSystemReduced(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    if (lifecycle === 'RESULT' || lifecycle === 'ERROR' || lifecycle === 'DISPOSED') return;
    const key = (event: KeyboardEvent) => {
      if (event.code === 'Escape' && !event.repeat && !event.defaultPrevented) {
        event.preventDefault();
        session.setPaused(session.lifecycle.store.getState().state !== 'PAUSED');
      }
      if (event.code === 'Backquote' && !event.repeat) setDebug((value) => !value);
    };
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('keydown', key);
    };
  }, [session, lifecycle]);
  const legacyTargetKey =
    snapshot.target === 'door'
      ? 'engineDoor'
      : snapshot.target === 'pickup'
        ? 'enginePickup'
        : snapshot.target === 'end'
          ? 'engineEnd'
          : 'engineAim';
  const targetKey =
    session.artifacts && snapshot.target === 'end'
      ? snapshot.held
        ? 'artifactDeposit'
        : 'artifactLaunchCargo'
      : snapshot.prompt && !['pickup', 'door', 'switch', 'finish'].includes(snapshot.prompt.action)
        ? (`interaction${snapshot.prompt.action}` as const)
        : legacyTargetKey;
  const eventKey =
    snapshot.event === 'door'
      ? 'engineDoorCue'
      : snapshot.event === 'pickup'
        ? 'enginePickupCue'
        : snapshot.event === 'blocked'
          ? 'engineBlocked'
          : snapshot.event === 'finish'
            ? 'engineComplete'
            : snapshot.event === 'footstep'
              ? 'engineFootstep'
              : snapshot.event
                ? (`engineEvent${snapshot.event}` as const)
                : 'engineQuiet';
  if (lifecycle === 'ERROR' || lifecycle === 'DISPOSED') return null;
  return (
    <div
      className={`engine-session${session.artifacts ? ' artifact-mode' : ''}`}
      data-session-state={lifecycle}
    >
      <CanvasBoundary onFailure={onFailure}>
        <GameCanvas
          fieldOfView={fieldOfView}
          registry={session.simulation.registry}
          config={session.simulation.config}
          artifact={session.artifacts}
          motor={session.simulation.controller}
          objects={session.simulation.objects}
          interaction={session.simulation.interaction}
          input={session.input.state}
          clipCamera={session.physics.clipCamera}
          thirdPerson={thirdPerson}
          bobbing={bobbing}
          paused={paused || snapshot.completed}
          assets={session.assets}
          fallbackMessage={t('engineLoadError')}
          debug={debug}
          reducedMotion={reducedMotion || systemReduced}
          onReady={session.attach}
          onFrame={session.tick}
          getDebug={session.debug}
          onFailure={onFailure}
        />
      </CanvasBoundary>
      <header className="engine-top">
        <div>
          <p className="dh-eyebrow">{t('station')} 13 / M0</p>
          <h1>{t(session.artifacts ? 'artifactTitle' : 'engineTitle')}</h1>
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
      {session.artifacts && <ArtifactPanel session={session.artifacts} paused={paused} />}
      {debug && <DebugOverlay locale={locale} metrics={snapshot} />}
      <div className="engine-reticle" aria-hidden="true">
        +
      </div>
      <div className="engine-objective" aria-live="polite">
        {t(
          session.artifacts
            ? 'artifactHelp'
            : snapshot.completed
              ? 'engineComplete'
              : snapshot.collected
                ? 'engineFindEnd'
                : 'engineFindItem',
        )}
      </div>
      <div className="engine-player-status">
        <span data-testid="player-state">{t(`player${snapshot.playerState}`)}</span>
        <label>
          {t('engineStamina')}{' '}
          <meter
            data-testid="player-stamina"
            min="0"
            max={prototypeDefinition.controller.maxStamina}
            value={snapshot.stamina}
          />
          <span>{Math.round(snapshot.stamina)}</span>
        </label>
      </div>
      <details className="engine-cargo" aria-label={t('cargoHeld')}>
        <summary>
          {t('cargoHeld')} · {snapshot.loadKg.toFixed(1)} kg
        </summary>
        <div data-testid="cargo-load">
          {t('cargoLoad')}: {snapshot.loadKg.toFixed(1)} kg
        </div>
        {(snapshot.held ?? snapshot.targetCargo) &&
          (() => {
            const cargo = snapshot.held ?? snapshot.targetCargo!;
            return (
              <>
                <strong>
                  {session.artifacts
                    ? artifactRegistry.text(session.artifacts.definition.name, locale)
                    : t(cargo.definition.label)}
                </strong>
                <div>
                  {t('cargoDurability')}: {Math.round(cargo.durability)} /{' '}
                  {cargo.definition.durability}
                </div>
                {cargo.definition.carriers === 2 && (
                  <p>{t(snapshot.held?.waiting ? 'cargoWaiting' : 'cargoPair')}</p>
                )}
              </>
            );
          })()}
        {(snapshot.target === 'door' || snapshot.doorOpen) && (
          <p data-testid="door-state">
            {t(snapshot.doorOpen ? 'cargoDoorOpen' : 'cargoDoorClosed')}
          </p>
        )}
        {snapshot.prompt?.disabled && <p role="status">{t(`reason${snapshot.prompt.disabled}`)}</p>}
        {snapshot.device && (
          <div>
            {t('cargoBattery')}: {snapshot.device.battery}% · {t('cargoUses')}:{' '}
            {snapshot.device.uses}
            <p>
              {t('cargoScan')}: {snapshot.device.readings.length}
            </p>
            {snapshot.device.readings.map((reading) => (
              <p key={reading.id}>
                {t(session.simulation.objects.objects.get(reading.id)!.definition.label)}:{' '}
                {Math.round(reading.durability)}
              </p>
            ))}
          </div>
        )}
        {snapshot.held && <p>{t('cargoPlacement')}</p>}
      </details>
      {snapshot.inspected && (
        <section className="engine-inspection" aria-label={t('cargoInspection')}>
          <strong>
            {session.artifacts
              ? artifactRegistry.text(session.artifacts.definition.name, locale)
              : t(snapshot.inspected.definition.label)}
          </strong>
          <p>
            {session.artifacts
              ? artifactRegistry.text(session.artifacts.definition.description, locale)
              : t(snapshot.inspected.definition.information)}
          </p>
          <p>
            {snapshot.inspected.definition.weight} kg · {t('cargoDurability')}:{' '}
            {Math.round(snapshot.inspected.durability)}
          </p>
          <GameButton
            onClick={() => {
              session.simulation.closeInspection();
              session.input.focus();
            }}
          >
            {t('close')}
          </GameButton>
        </section>
      )}
      {paused || snapshot.completed ? (
        <section className="engine-pause" aria-label={t('pause')}>
          <h2>
            {t(
              session.artifacts?.extraction.state === 'lost'
                ? 'artifactLost'
                : snapshot.completed
                  ? 'engineComplete'
                  : 'pause',
            )}
          </h2>
          <p>{t(session.artifacts ? 'artifactScope' : 'engineScope')}</p>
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
          <p>{t(session.artifacts ? 'artifactScope' : 'engineScope')}</p>
        </div>
        <details className="engine-settings">
          <summary>{t('settings')}</summary>
          <div className="engine-settings-content">
            <label>
              <input
                type="checkbox"
                checked={thirdPerson}
                onChange={(event) => setThirdPerson(event.target.checked)}
              />
              {t('engineThirdPerson')}
            </label>
            <label>
              <input
                type="checkbox"
                checked={bobbing}
                disabled={reducedMotion || systemReduced}
                onChange={(event) => setBobbing(event.target.checked)}
              />
              {t('engineBobbing')}
            </label>
            <details className="engine-bindings">
              <summary>{t('engineBindings')}</summary>
              <div>
                {(Object.keys(defaultBindings) as InputAction[]).map((action) => (
                  <label key={action}>
                    {t(`input${action}`)}
                    <input
                      aria-label={t(`input${action}`)}
                      value={bindings[action].join(' / ')}
                      readOnly
                      onKeyDown={(event) => {
                        if (event.code === 'Tab' || event.code === 'Escape') return;
                        event.preventDefault();
                        event.stopPropagation();
                        const accepted = session.input.rebind(action, event.code);
                        setBindingError(!accepted);
                        if (accepted) {
                          setVisualPreferences({
                            bindings: structuredClone(session.input.bindings),
                          });
                        }
                      }}
                    />
                  </label>
                ))}
                <p>{t(bindingError ? 'engineBindingError' : 'engineBindingHint')}</p>
                <label>
                  <input
                    type="checkbox"
                    onChange={(event) => {
                      session.input.setToggle('sprint', event.target.checked);
                    }}
                  />
                  {t('engineSprintToggle')}
                </label>
                <label>
                  <input
                    type="checkbox"
                    onChange={(event) => {
                      session.input.setToggle('crouch', event.target.checked);
                    }}
                  />
                  {t('engineCrouchToggle')}
                </label>
              </div>
            </details>
            <label>
              {t('engineQuality')}
              <select
                value={quality}
                onChange={(event) => setQuality(parseVisualQuality(event.target.value))}
              >
                {qualityLevels.map((q) => (
                  <option key={q} value={q}>
                    {t(`visual${q}`)}
                  </option>
                ))}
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
                value={sensitivity}
                onChange={(event) => {
                  setVisualPreferences({ sensitivity: Number(event.target.value) });
                }}
              />
            </label>
            <GameButton
              onClick={() => {
                void session.input.lock().then((ok) => setLockDenied(!ok));
              }}
            >
              {t('engineLock')}
            </GameButton>
          </div>
        </details>
        {lockDenied && <p role="status">{t('engineDrag')}</p>}
        {captions && (
          <p className="engine-caption" role="status">
            {t(eventKey)}
          </p>
        )}
        <div className="engine-object-actions">
          {(['drop', 'place', 'rotateBack', 'rotate', 'inspect'] as const).map((action) => (
            <GameButton
              key={action}
              disabled={
                paused ||
                snapshot.completed ||
                (action === 'inspect' ? !snapshot.held && !snapshot.targetCargo : !snapshot.held) ||
                (action === 'place' && !snapshot.canPlace)
              }
              onPointerDown={(event) => {
                event.preventDefault();
                session.input.command(action);
              }}
              onClick={(event) => {
                if (event.detail === 0) session.input.command(action);
              }}
            >
              {t(`input${action}`)} <kbd>{bindings[action][0]?.replace('Key', '')}</kbd>
            </GameButton>
          ))}
        </div>
        <div className="engine-controls">
          <VirtualJoystick
            input={session.input}
            label={t('engineJoystick')}
            disabled={paused || snapshot.completed}
          />
          <div className="engine-dpad" aria-label={t('engineMove')}>
            {(['forward', 'left', 'back', 'right'] as const).map((action, index) => (
              <button
                disabled={paused || snapshot.completed}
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
          <div className="engine-touch-actions">
            {(['sprint', 'crouch', 'jump'] as const).map((action) => (
              <button
                key={action}
                disabled={paused || snapshot.completed}
                aria-label={t(`input${action}`)}
                onPointerDown={(event) => {
                  event.preventDefault();
                  event.currentTarget.setPointerCapture(event.pointerId);
                  session.input.touch(event.pointerId, action);
                }}
                onPointerUp={(event) => session.input.release(event.pointerId)}
                onPointerCancel={(event) => session.input.release(event.pointerId)}
                onLostPointerCapture={(event) => session.input.release(event.pointerId)}
              >
                {t(`input${action}`)}
              </button>
            ))}
          </div>
          <GameButton
            variant="primary"
            disabled={
              !snapshot.prompt || Boolean(snapshot.prompt.disabled) || paused || snapshot.completed
            }
            onPointerDown={(event) => {
              event.preventDefault();
              session.input.interact();
            }}
            onClick={(event) => {
              // A secondary touch has no synthesized click; keyboard activation still does.
              if (event.detail === 0) session.input.interact();
            }}
          >
            {t(targetKey)} <kbd>{bindings.interact[0]?.replace('Key', '')}</kbd>
          </GameButton>
        </div>
      </footer>
    </div>
  );
}
export default function PrototypeGame({
  onExit,
  artifactId,
}: {
  onExit(): void;
  artifactId?: string;
}) {
  const locale = useUiStore((state) => state.locale);
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<{ attempt: number; session: SceneManager } | null>(null);
  const [progress, setProgress] = useState(0);
  const [failed, setFailed] = useState(false);
  const fail = useCallback(() => {
    loaded?.session.fail();
    setFailed(true);
  }, [loaded]);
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
      artifactId,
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
  }, [attempt, artifactId]);
  useEffect(() => {
    if (failed) loaded?.session.fail();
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
