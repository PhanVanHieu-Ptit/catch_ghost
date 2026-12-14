import { useSceneAudio } from '../audio/useSceneAudio';
import { lazy, Suspense, useEffect, useState } from 'react';
import { useStore } from 'zustand';
import { GameButton } from '@da-hanh/ui';
import { ghostCatalog } from '@da-hanh/content';
import { GhostSession, ghostRegistry } from '@/runtime/GhostSession';
import { translate } from '@/i18n';
import { useUiStore } from '@/ui/store';
import { GhostDebugPanel } from './GhostDebugPanel';
import { AnomalyHud } from './AnomalyHud';
import './ghosts.css';
const GhostScene = lazy(() => import('@/rendering/GhostScene'));

function SessionView({ definitionId, onExit }: { definitionId: string; onExit(): void }) {
  const locale = useUiStore((s) => s.locale),
    t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  // Create inside effect so StrictMode's effect replay disposes and recreates its own resources.
  const [session, setSession] = useState<GhostSession | null>(null);
  useEffect(() => {
    const current = new GhostSession(definitionId);
    let initialized = false;
    let handle = 0,
      last = performance.now();
    const frame = (now: number) => {
      if (!initialized) {
        initialized = true;
        setSession(current);
      }
      const dt = (now - last) / 1000;
      last = now;
      if (!document.hidden) current.advance(dt);
      handle = requestAnimationFrame(frame);
    };
    handle = requestAnimationFrame(frame);
    const keys = new Set<string>();
    const sync = () => {
      current.input.x =
        Number(keys.has('d') || keys.has('arrowright')) -
        Number(keys.has('a') || keys.has('arrowleft'));
      current.input.z =
        Number(keys.has('s') || keys.has('arrowdown')) -
        Number(keys.has('w') || keys.has('arrowup'));
    };
    const key = (e: KeyboardEvent) => {
      if (
        e.type === 'keydown' &&
        e.target instanceof HTMLElement &&
        e.target.closest('input,select,textarea')
      )
        return;
      const value = e.key.toLowerCase();
      if (!['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(value))
        return;
      e.preventDefault();
      if (e.type === 'keydown') keys.add(value);
      else keys.delete(value);
      sync();
    };
    const clear = () => {
      keys.clear();
      current.clearInput();
    };
    const visibility = () => {
      clear();
      last = performance.now();
    };
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    window.addEventListener('blur', clear);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      cancelAnimationFrame(handle);
      window.removeEventListener('keydown', key);
      window.removeEventListener('keyup', key);
      window.removeEventListener('blur', clear);
      document.removeEventListener('visibilitychange', visibility);
      current.dispose();
    };
  }, [definitionId]);
  return session ? (
    <LiveSession session={session} onExit={onExit} />
  ) : (
    <p role="status">{t('engineLoading')}</p>
  );
}
function LiveSession({ session, onExit }: { session: GhostSession; onExit(): void }) {
  const locale = useUiStore((s) => s.locale),
    t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  const snapshot = useStore(session.store),
    ghost = snapshot.ghosts[0]!,
    definition = ghostRegistry.require(session.definitionId);
  const [view, setView] = useState<'2d' | '3d'>('2d');
  const sound = useSceneAudio();
  useEffect(() => {
    if (!sound) return;
    let lastPosition = { ...session.store.getState().actor },
      lastStep = 0,
      lastScan = 0,
      lastEvidence = 0,
      lastAnchor = false;
    const update = () => {
      const current = session.store.getState();
      sound.audio.setScenePaused(current.paused);
      if (current.paused || document.hidden) {
        sound.audio.pause();
        return;
      }
      sound.audio.setListener({ ...current.actor, y: 1.5 });
      sound.audio.setOcclusionQuery((a, b) => !session.lineOfSight(a, b));
      sound.ghosts(
        current.events,
        new Map(current.ghosts.map((g) => [g.id, { ...g.position, y: 1.3 }])),
        current.time,
      );
      const distance = Math.hypot(
        current.actor.x - lastPosition.x,
        current.actor.z - lastPosition.z,
      );
      if (distance > 0.01 && current.time - lastStep >= 0.55) {
        sound.audio.footstep(current.actor.x < 6 ? 'concrete' : 'metal');
        lastStep = current.time;
      }
      if (
        (current.scanProgress > 0 && lastScan === 0) ||
        current.evidence.length > lastEvidence ||
        (current.anchor && !lastAnchor)
      )
        sound.audio.play('equipment');
      lastPosition = { ...current.actor };
      lastScan = current.scanProgress;
      lastEvidence = current.evidence.length;
      lastAnchor = !!current.anchor;
      sound.audio.setMusic(
        current.ghosts.some((g) => g.state === 'Chase' || g.state === 'Interact')
          ? 'danger'
          : current.ghosts.some((g) => g.state === 'Alert' || g.state === 'Investigate')
            ? 'tension'
            : 'calm',
      );
    };
    update();
    return session.store.subscribe(update);
  }, [sound, session]);
  const warning = [...snapshot.events].reverse().find((e) => e.type === 'warning');
  const control = (fn: () => void) => {
    fn();
    session.publish();
  };
  const hold = (x: number, z: number) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      session.setMove(x, z);
    },
    onPointerUp: () => session.clearInput(),
    onPointerCancel: () => session.clearInput(),
  });
  return (
    <main className="ghost-lab" tabIndex={-1}>
      <header>
        <div>
          <p className="dh-eyebrow">DA HANH / AI LAB</p>
          <h1>{t('ghostTitle')}</h1>
          <p>{t('ghostIntro')}</p>
        </div>
        <GameButton onClick={onExit}>{t('returnStation')}</GameButton>
      </header>
      <div className="ghost-toolbar">
        <GameButton
          onClick={() =>
            control(() => {
              session.system.wake(ghost.id);
            })
          }
        >
          {t('ghostWake')}
        </GameButton>
        <GameButton onClick={() => session.setPaused(!session.paused)}>
          {t(snapshot.paused ? 'ghostResume' : 'ghostPause')}
        </GameButton>
        <GameButton aria-pressed={view === '2d'} onClick={() => setView('2d')}>
          2D
        </GameButton>
        <GameButton aria-pressed={view === '3d'} onClick={() => setView('3d')}>
          3D
        </GameButton>
        <GameButton onClick={onExit}>{t('ghostReset')}</GameButton>
      </div>
      <AnomalyHud snapshot={snapshot.anomalyState} />
      <section className="ghost-workspace">
        <div>
          <div className="ghost-stage">
            {view === '3d' ? (
              <Suspense fallback={<p>{t('engineLoading')}</p>}>
                <GhostScene
                  paused={snapshot.paused}
                  ghost={session.ghost}
                  actor={session.actor}
                  effects={snapshot.effects}
                  path={ghost.path}
                  anchor={snapshot.anchor}
                  color={definition.color}
                  light={session.lightAt(session.ghost.position)}
                  failureMessage={t('mapWebGL')}
                />
              </Suspense>
            ) : (
              <svg viewBox="-4 -8 23 16" role="img" aria-label={t('ghostDebug')}>
                <rect x="-3" y="-7" width="21" height="14" fill="#233e41" />
                <path d="M6 -7V1M6 5V7" stroke="#9db5a9" strokeWidth=".5" />
                {ghost.path.length > 0 && (
                  <polyline
                    points={[ghost.position, ...ghost.path].map((p) => `${p.x},${p.z}`).join(' ')}
                    fill="none"
                    stroke="#dfb87b"
                    strokeWidth=".1"
                  />
                )}
                {ghost.perception.target && (
                  <line
                    x1={ghost.position.x}
                    y1={ghost.position.z}
                    x2={ghost.perception.target.position.x}
                    y2={ghost.perception.target.position.z}
                    stroke="#dfb87b"
                    strokeWidth=".05"
                    strokeDasharray=".2 .2"
                  />
                )}
                {snapshot.anchor && (
                  <circle
                    cx={snapshot.anchor.x}
                    cy={snapshot.anchor.z}
                    r="1"
                    fill="none"
                    stroke="#9de3ca"
                    strokeWidth=".1"
                  />
                )}
                {ghost.state !== 'Captured' && (
                  <g>
                    <circle
                      cx={ghost.position.x}
                      cy={ghost.position.z}
                      r=".5"
                      fill={definition.color}
                    />
                    <text
                      x={ghost.position.x}
                      y={ghost.position.z - 1}
                      fill="white"
                      fontSize=".6"
                      textAnchor="middle"
                    >
                      G
                    </text>
                  </g>
                )}
                {snapshot.effects
                  .filter((e) => e.decoy)
                  .map((e) => (
                    <rect
                      key={e.id}
                      x={e.position.x - 0.4}
                      y={e.position.z - 0.4}
                      width=".8"
                      height=".8"
                      fill="none"
                      stroke={definition.color}
                      strokeWidth=".08"
                    />
                  ))}
                <circle cx={snapshot.actor.x} cy={snapshot.actor.z} r=".35" fill="#a6f1d8" />
                <text
                  x={snapshot.actor.x}
                  y={snapshot.actor.z - 0.7}
                  fill="white"
                  fontSize=".6"
                  textAnchor="middle"
                >
                  P
                </text>
              </svg>
            )}
          </div>
          <div className="ghost-warning" role="status">
            {snapshot.paused
              ? t('ghostPaused')
              : snapshot.capsule
                ? t('ghostCapsule')
                : warning
                  ? `${t('ghostWarning')}: ${ghostRegistry.text(warning.cue, locale)}`
                  : t('ghostScope')}
          </div>
          <p>
            <output data-testid="ghost-clock">{snapshot.time.toFixed(1)}</output> s
          </p>
          <p data-testid="ghost-health">
            {t('ghostHealth')}: {snapshot.health} · {t('ghostBattery')}:{' '}
            {snapshot.battery.toFixed(1)} · ({snapshot.actor.x.toFixed(1)},{' '}
            {snapshot.actor.z.toFixed(1)})
          </p>
          <div className="ghost-dpad">
            <button
              {...hold(0, -1)}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') session.setMove(0, -1);
              }}
              onKeyUp={() => session.clearInput()}
            >
              {t('ghostNorth')}
            </button>
            <button
              {...hold(-1, 0)}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') session.setMove(-1, 0);
              }}
              onKeyUp={() => session.clearInput()}
            >
              {t('ghostWest')}
            </button>
            <button
              {...hold(1, 0)}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') session.setMove(1, 0);
              }}
              onKeyUp={() => session.clearInput()}
            >
              {t('ghostEast')}
            </button>
            <button
              {...hold(0, 1)}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') session.setMove(0, 1);
              }}
              onKeyUp={() => session.clearInput()}
            >
              {t('ghostSouth')}
            </button>
          </div>
          <div className="ghost-toolbar">
            <GameButton onClick={() => control(() => session.stimulus('noise'))}>
              {t('ghostNoise')}
            </GameButton>
            <GameButton onClick={() => control(() => session.stimulus('artifact'))}>
              {t('ghostArtifact')}
            </GameButton>
            <GameButton onClick={() => control(() => session.stimulus('anomaly'))}>
              {t('ghostAnomaly')}
            </GameButton>
            <GameButton
              onClick={() =>
                control(() => {
                  session.stabilize();
                })
              }
            >
              {t('ghostCalm')}
            </GameButton>
          </div>
          <label>
            {t('ghostLight')}{' '}
            <input
              type="range"
              min="0"
              max="1"
              step=".05"
              value={snapshot.light}
              onChange={(e) =>
                control(() => {
                  session.setLight(Number(e.target.value));
                })
              }
            />
          </label>
        </div>
        <section className="ghost-equipment">
          <h2>{ghostRegistry.text(definition.name, locale)}</h2>
          <p>{ghostRegistry.text(definition.description, locale)}</p>
          <p>
            {t('ghostRecipe')}: {t(`ghost${definition.capture.recipe}`)} · {t('ghostFrequency')}:{' '}
            {definition.capture.frequency.toFixed(2)}
          </p>
          <p>{t('ghostHelp')}</p>
          <button
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              session.setScanning(true);
            }}
            onPointerUp={() => {
              session.setScanning(false);
            }}
            onPointerCancel={() => {
              session.setScanning(false);
            }}
            onKeyDown={(e) => {
              if (e.key === ' ' || e.key === 'Enter') {
                e.preventDefault();
                session.setScanning(true);
              }
            }}
            onKeyUp={() => {
              session.setScanning(false);
            }}
            onBlur={() => {
              session.setScanning(false);
            }}
          >
            {t('ghostScan')}
          </button>
          <progress max="1" value={snapshot.scanProgress} aria-label={t('ghostScan')} />
          <p data-testid="ghost-evidence">
            {t('ghostEvidence')}: {snapshot.evidence.length} / 3
          </p>
          <label>
            {t('ghostIdentity')}
            <select
              value={session.identifiedAs ?? ''}
              onChange={(e) =>
                control(() => {
                  session.configure({ identifiedAs: e.target.value || null });
                })
              }
            >
              <option value="">{t('ghostUnknown')}</option>
              {ghostRegistry.all().map((d) => (
                <option key={d.id} value={d.id}>
                  {ghostRegistry.text(d.name, locale)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('ghostRecipe')}
            <select
              value={session.recipe}
              onChange={(e) =>
                control(() => {
                  session.configure({ recipe: e.target.value });
                })
              }
            >
              {(['rolling', 'held', 'alternating'] as const).map((r) => (
                <option key={r} value={r}>
                  {t(`ghost${r}`)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('ghostFrequency')}
            <input
              type="number"
              min="0"
              max="1"
              step=".01"
              value={Number.isFinite(session.frequency) ? session.frequency : ''}
              onChange={(e) =>
                control(() => {
                  session.configure({ frequency: e.target.valueAsNumber });
                })
              }
            />
          </label>
          <div className="ghost-toolbar">
            <GameButton
              onClick={() =>
                control(() => {
                  session.deployAnchor();
                })
              }
            >
              {t('ghostAnchor')}
            </GameButton>
            <GameButton
              onClick={() =>
                control(() => {
                  session.extinguish();
                })
              }
            >
              {t('ghostExtinguish')}
            </GameButton>
            <GameButton
              disabled={snapshot.eligibility !== null || snapshot.channeling || snapshot.paused}
              onClick={() =>
                control(() => {
                  session.capture();
                })
              }
            >
              {t('ghostCapture')}
            </GameButton>
            <GameButton
              disabled={!snapshot.channeling}
              onClick={() => control(() => session.stopCapture())}
            >
              {t('ghostStop')}
            </GameButton>
          </div>
          <p role="status" data-testid="ghost-eligibility">
            {snapshot.eligibility ? t(`ghostReason${snapshot.eligibility}`) : t('ghostReady')}
          </p>
          <label>
            {t('ghostCoherence')}
            <progress max="100" value={ghost.coherence} />
            <output data-testid="ghost-coherence">{ghost.coherence.toFixed(1)}</output>
          </label>
        </section>
        <GhostDebugPanel
          ghost={ghost}
          events={snapshot.events}
          catalog={ghostCatalog}
          locale={locale}
        />
      </section>
      <p>{t('ghostScope')}</p>
    </main>
  );
}
export default function GhostLab({ onExit }: { onExit(): void }) {
  const locale = useUiStore((s) => s.locale),
    t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  const [selected, setSelected] = useState(ghostRegistry.all()[0]!.id),
    [running, setRunning] = useState(false);
  if (running) return <SessionView definitionId={selected} onExit={() => setRunning(false)} />;
  return (
    <main className="ghost-lab">
      <header>
        <div>
          <h1>{t('ghostTitle')}</h1>
          <p>{t('ghostIntro')}</p>
        </div>
        <GameButton onClick={onExit}>{t('returnStation')}</GameButton>
      </header>
      <label>
        {t('ghostSelect')}
        <select value={selected} onChange={(e) => setSelected(e.target.value)}>
          {ghostRegistry.all().map((g) => (
            <option key={g.id} value={g.id}>
              {ghostRegistry.text(g.name, locale)}
            </option>
          ))}
        </select>
      </label>
      <GameButton onClick={() => setRunning(true)}>{t('ghostEnter')}</GameButton>
      <div className="ghost-catalog">
        {ghostRegistry.all().map((g) => (
          <article key={g.id}>
            <h2>{ghostRegistry.text(g.name, locale)}</h2>
            <p>{ghostRegistry.text(g.description, locale)}</p>
            <p>{ghostRegistry.text(g.cue, locale)}</p>
          </article>
        ))}
      </div>
      <p>{t('ghostScope')}</p>
    </main>
  );
}
