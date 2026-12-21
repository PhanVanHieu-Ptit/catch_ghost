import { baseCatalog } from '@da-hanh/content';
import { SessionSettings } from './SessionSettings';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useStore } from 'zustand';
import { GameButton } from '@da-hanh/ui';
import {
  TutorialSession,
  tutorialLessons,
  TUTORIAL_KEY,
  parseTutorialProgress,
} from '@/runtime/TutorialSession';
import { experienceTranslate, type ExperienceKey } from '@/i18n/experience';
import { translate } from '@/i18n';
import { useUiStore } from '@/ui/store';
import { SceneManager } from '@/runtime/SceneManager';
import { useInputPreferences } from './useInputPreferences';
import { GameCanvas } from '@/rendering/GameCanvas';
import { VirtualJoystick } from './VirtualJoystick';
import { InventorySession } from './InventoryPanel';
import { CaptureConsole, MissionSessionView } from './MissionOperations';
import { AnomalyPractice } from './AnomalyLab';
import './experience.css';
import './prototype.css';

function Movement({ training }: { training: TutorialSession }) {
  const [scene, setScene] = useState<SceneManager | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const locale = useUiStore((s) => s.locale);
  useEffect(() => {
    const abort = new AbortController();
    let current: SceneManager | null = null;
    void SceneManager.load(
      () => {},
      () => {},
      abort.signal,
    )
      .then((s) => {
        if (abort.signal.aborted) {
          s.dispose();
          return;
        }
        current = s;
        setScene(s);
      })
      .catch(() => {
        if (!abort.signal.aborted) setFailed(true);
      });
    return () => {
      abort.abort();
      current?.dispose();
    };
  }, [attempt]);
  const fail = useCallback(() => {
    scene?.fail();
    setFailed(true);
  }, [scene]);
  const t = (k: Parameters<typeof translate>[1]) => translate(locale, k);
  if (failed)
    return (
      <section role="alert">
        <p>{t('engineLoadError')}</p>
        <GameButton
          onClick={() => {
            setScene(null);
            setFailed(false);
            setAttempt((a) => a + 1);
          }}
        >
          {t('retry')}
        </GameButton>
      </section>
    );
  return scene ? (
    <MovementScene scene={scene} training={training} onFailure={fail} />
  ) : (
    <p role="status">{t('engineLoading')}</p>
  );
}
function MovementScene({
  scene: s,
  training,
  onFailure,
}: {
  scene: SceneManager;
  training: TutorialSession;
  onFailure(): void;
}) {
  useInputPreferences(s.input);
  const snapshot = useStore(s.store);
  const locale = useUiStore((state) => state.locale);
  const fieldOfView = useUiStore((s) => s.fieldOfView);
  const reduced = useUiStore((state) => state.reducedMotion);
  const lifecycle = useStore(s.lifecycle.store, (state) => state.state);
  const paused = lifecycle === 'PAUSED';
  useEffect(() => {
    if (lifecycle === 'ERROR') onFailure();
  }, [lifecycle, onFailure]);
  const t = (k: Parameters<typeof translate>[1]) => translate(locale, k);
  useEffect(() => {
    training.observe(snapshot, s.input.state.yaw, s.input.state.pitch);
  }, [training, snapshot, s]);
  useEffect(() => {
    if (lifecycle === 'RESULT' || lifecycle === 'ERROR' || lifecycle === 'DISPOSED') return;
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && !e.repeat && !e.defaultPrevented) {
        e.preventDefault();
        s.setPaused(s.lifecycle.store.getState().state !== 'PAUSED');
      }
    };
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('keydown', key);
    };
  }, [s, lifecycle]);
  if (lifecycle === 'ERROR' || lifecycle === 'DISPOSED') return null;
  return (
    <section className="training-movement">
      <div className="training-viewport">
        <GameCanvas
          fieldOfView={fieldOfView}
          registry={s.simulation.registry}
          config={s.simulation.config}
          motor={s.simulation.controller}
          objects={s.simulation.objects}
          interaction={s.simulation.interaction}
          input={s.input.state}
          clipCamera={s.physics.clipCamera}
          thirdPerson={false}
          bobbing={false}
          paused={paused}
          assets={s.assets}
          fallbackMessage={t('engineLoadError')}
          debug={false}
          reducedMotion={reduced}
          onReady={s.attach}
          onFrame={s.tick}
          getDebug={s.debug}
          onFailure={onFailure}
        />
        <span className="engine-reticle" aria-hidden="true">
          +
        </span>
      </div>
      <div className="training-controls">
        <VirtualJoystick input={s.input} label={t('engineJoystick')} disabled={paused} />
        <div className="training-dpad">
          {(['forward', 'left', 'back', 'right'] as const).map((action) => (
            <button
              key={action}
              aria-label={t(`input${action}`)}
              disabled={paused}
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                s.input.touch(e.pointerId, action);
              }}
              onPointerUp={(e) => s.input.release(e.pointerId)}
              onPointerCancel={(e) => s.input.release(e.pointerId)}
              onLostPointerCapture={(e) => s.input.release(e.pointerId)}
            >
              {t(`input${action}`)}
            </button>
          ))}
        </div>
        <GameButton
          disabled={paused || !snapshot.prompt || !!snapshot.prompt.disabled}
          onClick={() => s.input.interact()}
        >
          {t('inputinteract')}
        </GameButton>
        <GameButton disabled={paused || !snapshot.held} onClick={() => s.input.command('drop')}>
          {t('inputdrop')}
        </GameButton>
        <GameButton
          onClick={() => {
            s.setPaused(!paused);
            if (paused) s.input.focus();
          }}
        >
          {t(paused ? 'engineResume' : 'pause')}
        </GameButton>
      </div>
      <p role="status">
        {snapshot.held
          ? `${t(snapshot.held.definition.label)} · ${snapshot.loadKg} kg`
          : snapshot.prompt
            ? t(snapshot.prompt.disabled ? `reason${snapshot.prompt.disabled}` : 'inputinteract')
            : t('engineAim')}
      </p>
    </section>
  );
}
export default function Tutorial({ onExit }: { onExit(): void }) {
  const locale = useUiStore((s) => s.locale);
  const [instance, setInstance] = useState(0);
  const [progress, setProgress] = useState(() => {
    try {
      return parseTutorialProgress(JSON.parse(localStorage.getItem(TUTORIAL_KEY) ?? 'null'));
    } catch {
      return 0;
    }
  });
  const initialLesson = useRef(progress);
  const [session, setSession] = useState<TutorialSession | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const ux = (k: ExperienceKey) => experienceTranslate(locale, k);
  useEffect(() => {
    const current = new TutorialSession(initialLesson.current);
    setSession(current);
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      if (!document.hidden) current.advance(Math.min(0.25, (now - last) / 1000));
      last = now;
    }, 100);
    return () => {
      clearInterval(timer);
      current.dispose();
    };
  }, [instance]);
  const save = (lesson: number) => {
    initialLesson.current = lesson;
    setProgress(lesson);
    session?.setLesson(lesson);
    try {
      localStorage.setItem(TUTORIAL_KEY, JSON.stringify({ version: 1, lesson }));
      setSaveFailed(false);
    } catch {
      setSaveFailed(true);
    }
    requestAnimationFrame(() => heading.current?.focus());
  };
  const restart = (lesson: number) => {
    save(lesson);
    setInstance((i) => i + 1);
  };
  return (
    <main className="tutorial-shell">
      <header>
        <SessionSettings />
        <h1 ref={heading} tabIndex={-1}>
          {ux('tutorial')}
        </h1>
        <label>
          {translate(locale, 'language')}
          <select
            value={locale}
            onChange={(e) => useUiStore.getState().setLocale(e.target.value === 'en' ? 'en' : 'vi')}
          >
            <option value="vi">VI</option>
            <option value="en">EN</option>
          </select>
        </label>
        <GameButton onClick={onExit}>{ux('skip')}</GameButton>
      </header>
      <p>{ux('practice')}</p>
      {saveFailed && <p role="alert">{ux('progressLost')}</p>}
      <progress aria-label={ux('tutorial')} max={8} value={progress} />
      {session && (
        <Lesson
          session={session}
          next={() => save(progress + 1)}
          restart={() => restart(progress)}
        />
      )}
      {progress === 8 && (
        <div className="dh-actions">
          <GameButton onClick={() => restart(0)}>{ux('replay')}</GameButton>
          <GameButton onClick={onExit}>{translate(locale, 'returnStation')}</GameButton>
        </div>
      )}
    </main>
  );
}
function Lesson({
  session: s,
  next,
  restart,
}: {
  session: TutorialSession;
  next(): void;
  restart(): void;
}) {
  const state = useStore(s.store);
  const locale = useUiStore((s) => s.locale);
  const ux = (k: ExperienceKey) => experienceTranslate(locale, k);
  const key = tutorialLessons[state.lesson];
  if (!key) return <h2>{ux('finished')}</h2>;
  return (
    <section aria-label={ux(key)}>
      <h2>
        {ux('lesson')} {state.lesson + 1}/8 · {ux(key)}
      </h2>
      <p className="training-instruction">{ux(`${key}Hint`)}</p>
      {state.lesson < 2 && <Movement key={state.lesson} training={s} />}
      {state.lesson === 0 && (
        <p>
          {state.moved ? '✓' : '○'} {ux('movementDone')} · {state.looked ? '✓' : '○'}{' '}
          {ux('lookDone')}
        </p>
      )}
      {state.lesson === 2 && <InventorySession controller={s.inventory} />}
      {(state.lesson === 3 || state.lesson === 4) && state.capture && (
        <CaptureConsole
          snapshot={state.capture}
          locale={locale}
          send={(a) => s.captureCommand(a)}
          disabled={false}
        />
      )}
      {state.lesson === 5 && <AnomalyPractice session={s.anomaly} onExit={restart} />}
      {state.lesson === 6 && state.mission && (
        <MissionSessionView
          view={state.mission}
          locale={locale}
          send={(a) => s.missionCommand(a)}
        />
      )}
      {state.lesson === 7 && (
        <section className="mission-card">
          <p>
            {ux('credits')}: {state.base.credits} · {ux('cost')}:{' '}
            {baseCatalog.upgrades.find((u) => u.id === 'open-rest')!.credits}
          </p>
          <GameButton disabled={state.completed} onClick={() => s.upgrade()}>
            {ux('upgradeAction')}
          </GameButton>
        </section>
      )}
      <div className="training-next">
        <p role="status">{ux(state.completed ? 'complete' : 'waiting')}</p>
        <GameButton disabled={!state.completed} onClick={next}>
          {ux('next')}
        </GameButton>
        <GameButton onClick={restart}>{ux('restartLesson')}</GameButton>
      </div>
    </section>
  );
}
