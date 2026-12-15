import { parseVisualQuality, qualityLevels } from '../config/visual';
import { SessionSettings } from './SessionSettings';
import { useInputPreferences } from './useInputPreferences';
import { Component, useCallback, useEffect, useState, type PropsWithChildren } from 'react';
import { useStore } from 'zustand';
import { baseCatalog, ghostCatalog, missionCatalog } from '@da-hanh/content';
import type { BaseAction, BaseAreaId, BaseState, Locale } from '@da-hanh/shared';
import { localBase } from '../runtime/BaseController';
import { BaseSession } from '../runtime/BaseSession';
import { BaseScene } from '../rendering/BaseScene';
import { baseTranslate, type BaseCopyKey } from '../i18n/base';
import { useUiStore } from '../ui/store';
import { VirtualJoystick } from './VirtualJoystick';
import './base.css';

class SceneBoundary extends Component<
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
const unlocked = (s: BaseState, id: BaseAreaId) =>
  baseCatalog.areas.some((a) => a.id === id && a.initial) ||
  baseCatalog.upgrades.some(
    (u) => u.effect === 'area' && u.area === id && s.upgrades.includes(u.id),
  );
function Console({
  area,
  state,
  locale,
  session,
  onMission,
}: {
  area: BaseAreaId;
  state: BaseState;
  locale: Locale;
  session: BaseSession;
  onMission(invite: boolean): void;
}) {
  const t = (key: BaseCopyKey) => baseTranslate(locale, key),
    text = (key: string) => baseCatalog.strings[locale][key] ?? key;
  const send = (a: BaseAction) => void localBase.command(a);
  const speciesName = (id: string) => {
    const g = ghostCatalog.ghosts.find((g) => g.id === id);
    return g ? ghostCatalog.strings[locale][g.name] : id;
  };
  const [assistant, setAssistant] = useState(''),
    [slot, setSlot] = useState(0),
    [socket, setSocket] = useState(baseCatalog.sockets.find((s) => s.area === area)!.id),
    [rotation, setRotation] = useState<0 | 1 | 2 | 3>(0);
  return (
    <>
      {area === 'operations' && (
        <>
          <label>
            {t('mission')}
            <select
              value={state.selectedMission}
              onChange={(e) => send({ type: 'selectMission', id: e.target.value })}
            >
              {missionCatalog.missions.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name[locale]}
                </option>
              ))}
            </select>
          </label>
          <div className="base-actions">
            <button onClick={() => onMission(false)}>{t('deploy')}</button>
            <button onClick={() => onMission(true)}>{t('invite')}</button>
          </div>
          <p>{t('inviteInfo')}</p>
        </>
      )}
      {area === 'vault' && (
        <>
          <label>
            {t('slot')}
            <select value={slot} onChange={(e) => setSlot(Number(e.target.value))}>
              {Array.from({ length: baseCatalog.rules.displaySlots }, (_, i) => (
                <option key={i} value={i}>
                  {i + 1}
                </option>
              ))}
            </select>
          </label>
          {state.artifacts.map((id) => (
            <article key={id}>
              <span>
                {id === baseCatalog.starterArtifact ? t('sample') : text(`artifact.${id}`)}
              </span>
              <button onClick={() => send({ type: 'display', artifactId: id, slot })}>
                {t('display')}
              </button>
            </article>
          ))}
          <p>
            {state.displays
              .map(
                (d) =>
                  `${d.slot + 1}: ${d.artifactId === baseCatalog.starterArtifact ? t('sample') : text(`artifact.${d.artifactId}`)}`,
              )
              .join(' · ')}
          </p>
        </>
      )}
      {(area === 'habitat' || area === 'rest') && (
        <>
          <p>{t('careInfo')}</p>
          {state.habitats.map((h) => (
            <article key={h.speciesId}>
              <h3>{speciesName(h.speciesId)}</h3>
              <p>
                {h.active ? t('active') : t('archive')} · {t('comfort')} {h.comfort}/
                {baseCatalog.rules.maxComfort}
              </p>
              <p>
                {t('careLeft')}: {baseCatalog.rules.careActions - h.careActions}
              </p>
              <button
                disabled={
                  !h.active ||
                  h.careActions >= baseCatalog.rules.careActions ||
                  h.comfort >= baseCatalog.rules.maxComfort
                }
                onClick={() => send({ type: 'care', speciesId: h.speciesId })}
              >
                {t('care')}
              </button>
              <button
                onClick={() =>
                  send({ type: h.active ? 'archive' : 'activate', speciesId: h.speciesId })
                }
              >
                {t(h.active ? 'archive' : 'activate')}
              </button>
            </article>
          ))}
          {area === 'rest' && <p>{t('rest')}</p>}
        </>
      )}
      {area === 'research' && (
        <>
          <p>{t('researchInfo')}</p>
          <label>
            {t('assistant')}
            <select value={assistant} onChange={(e) => setAssistant(e.target.value)}>
              <option value="">{t('none')}</option>
              {state.habitats
                .filter((h) => h.active)
                .map((h) => (
                  <option key={h.speciesId} value={h.speciesId}>
                    {speciesName(h.speciesId)}
                  </option>
                ))}
            </select>
          </label>
          {baseCatalog.projects.map((p) => {
            const v = state.projects.find((v) => v.id === p.id)!;
            return (
              <article key={p.id}>
                <h3>{text(p.name)}</h3>
                <p>
                  {speciesName(p.speciesId)} · {p.credits} {t('credits')} · +{p.reward}{' '}
                  {t('research')}
                </p>
                <progress aria-label={text(p.name)} value={v.progress} max={p.workSeconds} />
                {v.completed ? (
                  <p>
                    {t('completed')} · {text(p.clue)}
                  </p>
                ) : (
                  <button
                    disabled={
                      Boolean(state.activeProject) ||
                      !state.habitats.some((h) => h.active && h.speciesId === p.speciesId)
                    }
                    onClick={() =>
                      send({ type: 'research', id: p.id, assistant: assistant || null })
                    }
                  >
                    {t('start')}
                  </button>
                )}
              </article>
            );
          })}
        </>
      )}
      {area === 'workshop' && (
        <>
          {baseCatalog.recipes.map((r) => (
            <article key={r.id}>
              <h3>{text(r.name)}</h3>
              <p>
                {r.materials} {t('materials')} · {r.credits} {t('credits')}
              </p>
              {r.projectId && !state.projects.some((p) => p.id === r.projectId && p.completed) && (
                <p>{t('prerequisite')}</p>
              )}
              <button
                disabled={Boolean(
                  r.projectId && !state.projects.some((p) => p.id === r.projectId && p.completed),
                )}
                onClick={() => send({ type: 'craft', id: r.id })}
              >
                {t('craft')}
              </button>
            </article>
          ))}
          <h3>{t('equipment')}</h3>
          <p>{t('equipmentInfo')}</p>
          {Object.entries(state.equipment).map(([id, n]) => (
            <p key={id}>
              {text(baseCatalog.recipes.find((r) => r.output === id)!.name)} × {n}
            </p>
          ))}
        </>
      )}
      {area === 'archives' && (
        <>
          {state.projects.filter((p) => p.completed).length === 0 && <p>{t('empty')}</p>}
          {state.projects
            .filter((p) => p.completed)
            .map((p) => {
              const def = baseCatalog.projects.find((d) => d.id === p.id)!;
              return (
                <article key={p.id}>
                  <h3>{text(def.name)}</h3>
                  <p>{text(def.clue)}</p>
                </article>
              );
            })}
        </>
      )}
      {area === 'simulation' && (
        <>
          <p>{t('practiceInfo')}</p>
          <p>
            {t('trainingCount')}: {state.trainingCompletions}
          </p>
          <button onClick={() => session.startTraining()}>{t('practice')}</button>
        </>
      )}
      <h3>{t('upgrade')}</h3>
      {baseCatalog.upgrades
        .filter((u) => area === 'operations' || u.area === area)
        .map((u) => (
          <article key={u.id}>
            <span>{text(u.name)}</span>
            <p>
              {u.credits} {t('credits')} · {u.researchRequired} {t('research')}
            </p>
            <button
              disabled={state.upgrades.includes(u.id)}
              onClick={() => send({ type: 'upgrade', id: u.id })}
            >
              {state.upgrades.includes(u.id) ? t('completed') : t('upgrade')}
            </button>
          </article>
        ))}
      <details>
        <summary>{t('decoration')}</summary>
        <label>
          {t('socket')}
          <select value={socket} onChange={(e) => setSocket(e.target.value)}>
            {baseCatalog.sockets
              .filter((s) => unlocked(state, s.area))
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {text(baseCatalog.areas.find((a) => a.id === s.area)!.name)}
                </option>
              ))}
          </select>
        </label>
        <label>
          {t('rotation')}
          <select
            value={rotation}
            onChange={(e) => setRotation(Number(e.target.value) as 0 | 1 | 2 | 3)}
          >
            {[0, 1, 2, 3].map((n) => (
              <option key={n} value={n}>
                {n * 90}°
              </option>
            ))}
          </select>
        </label>
        {baseCatalog.decorations.map((d) => (
          <article key={d.id}>
            <span>{text(d.name)}</span>
            <button
              onClick={() =>
                send({ type: 'decorate', decorationId: d.id, socketId: socket, rotation })
              }
            >
              {t('place')}
            </button>
          </article>
        ))}
        <button
          disabled={!state.decorations.some((d) => d.socketId === socket)}
          onClick={() => send({ type: 'removeDecoration', socketId: socket })}
        >
          {t('remove')}
        </button>
      </details>
    </>
  );
}
function HubSession({
  session: s,
  onExit,
  onMission,
}: {
  session: BaseSession;
  onExit(): void;
  onMission(invite: boolean): void;
}) {
  useInputPreferences(s.input);
  const fieldOfView = useUiStore((v) => v.fieldOfView);
  const quality = useUiStore((v) => v.quality);
  const sensitivity = useUiStore((v) => v.sensitivity);
  const setVisualPreferences = useUiStore((v) => v.setPreferences);
  const reducedMotion = useUiStore((v) => v.reducedMotion);
  const locale = useUiStore((v) => v.locale),
    setLocale = useUiStore((v) => v.setLocale),
    view = useStore(localBase.store),
    state = view.state,
    world = useStore(s.store);
  const t = (key: BaseCopyKey) => baseTranslate(locale, key);
  const [paused, setPaused] = useState(false),
    [third, setThird] = useState(false),
    [backup, setBackup] = useState(''),
    [failed, setFailed] = useState(false);
  const fail = useCallback(() => setFailed(true), []);
  useEffect(() => {
    s.sync(state);
  }, [s, state]);
  useEffect(() => {
    s.pause(paused || Boolean(world.opened) || view.corrupt || view.conflict || failed);
  }, [s, paused, world.opened, view.corrupt, view.conflict, failed]);
  useEffect(() => {
    let previous = performance.now();
    const timer = setInterval(() => {
      const now = performance.now(),
        dt = (now - previous) / 1000;
      previous = now;
      if (!document.hidden && !paused && !failed && dt <= 0.25) void localBase.advance(dt);
    }, 100);
    const blur = () => setPaused(true);
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        if (s.store.getState().opened) s.close();
        else setPaused((v) => !v);
      }
    };
    window.addEventListener('keydown', key);
    window.addEventListener('blur', blur);
    return () => {
      clearInterval(timer);
      window.removeEventListener('keydown', key);
      window.removeEventListener('blur', blur);
    };
  }, [s, paused, failed]);
  const error = view.error
    ? t(
        view.error === 'comfort'
          ? 'comfortError'
          : view.error === 'storage'
            ? 'unsaved'
            : view.error,
      )
    : null;
  return (
    <main className="base-hub">
      <header>
        <div>
          <p className="dh-eyebrow">DA HANH / 2042</p>
          <h1>{t('title')}</h1>
          <SessionSettings />
        </div>
        <label>
          {t('language')}
          <select value={locale} onChange={(e) => setLocale(e.target.value === 'en' ? 'en' : 'vi')}>
            <option value="vi">VI</option>
            <option value="en">EN</option>
          </select>
        </label>
        <button onClick={onExit}>{t('back')}</button>
      </header>
      <p>{t('scope')}</p>
      <div className="base-status">
        <span>
          {t('credits')}: {state.credits}
        </span>
        <span>
          {t('materials')}: {state.materials}
        </span>
        <span>
          {t('research')}: {state.totalResearch}
        </span>
        <output aria-live="polite">
          {view.corrupt
            ? t('corrupt')
            : view.conflict
              ? t('conflict')
              : view.unsaved
                ? t('unsaved')
                : t('save')}
        </output>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="base-layout">
        <section className="base-viewport" aria-label="3D">
          {failed ? (
            <p role="alert">{t('failed')}</p>
          ) : (
            <SceneBoundary onFailure={fail}>
              <BaseScene
                fieldOfView={fieldOfView}
                session={s}
                state={state}
                locale={locale}
                reducedMotion={reducedMotion}
                thirdPerson={third}
                paused={paused || Boolean(world.opened) || view.corrupt || view.conflict || failed}
                onFailure={fail}
              />
            </SceneBoundary>
          )}
          <span className="base-reticle" aria-hidden="true">
            +
          </span>
          <div className="base-scene-hud">
            <output data-testid="base-position">
              {world.x.toFixed(1)} / {world.z.toFixed(1)}
            </output>
            {world.training > 0 && (
              <p>
                {t('practice')}: {world.training}/4
              </p>
            )}
            {world.trained && <p role="status">{t('trained')}</p>}
          </div>
          <div className="base-touch">
            <VirtualJoystick
              input={s.input}
              label={t('controls')}
              disabled={paused || Boolean(world.opened)}
            />
            <button
              disabled={!world.target || paused || Boolean(world.opened)}
              onClick={() => s.open()}
            >
              {t('interact')} {world.target && baseCatalog.strings[locale][`area.${world.target}`]}{' '}
              · E
            </button>
          </div>
          {paused && (
            <div className="base-paused">
              <p>{t('pause')}</p>
              <button
                onClick={() => {
                  setPaused(false);
                  s.input.focus();
                }}
              >
                {t('resume')}
              </button>
            </div>
          )}
        </section>
        <aside className="base-directory">
          <h2>{t('title')}</h2>
          <p>{t('controls')}</p>
          {baseCatalog.areas.map((a, i) => (
            <p key={a.id}>
              0{i + 1} · {baseCatalog.strings[locale][a.name]}
              <small>
                {unlocked(state, a.id) ? t('unlocked') : t('lockedArea')} · {a.position[0]} /{' '}
                {a.position[2]}
              </small>
            </p>
          ))}
        </aside>
      </div>
      <div className="base-actions">
        <button onClick={() => setPaused((v) => !v)}>{t(paused ? 'resume' : 'pause')}</button>
        <label>
          {t('quality')}
          <select
            value={quality}
            onChange={(e) =>
              setVisualPreferences({
                quality: parseVisualQuality(e.target.value),
              })
            }
          >
            {qualityLevels.map((q) => (
              <option key={q} value={q}>
                {t(q)}
              </option>
            ))}
          </select>
        </label>
        <label>
          <input type="checkbox" checked={third} onChange={(e) => setThird(e.target.checked)} />
          {t('third')}
        </label>
        <label>
          {t('sensitivity')}
          <input
            type="range"
            min="0.2"
            max="2"
            step="0.1"
            value={sensitivity}
            onChange={(e) => {
              setVisualPreferences({ sensitivity: Number(e.target.value) });
            }}
          />
        </label>
      </div>
      <p>{t('starter')}</p>
      <p>{t('careInfo')}</p>
      <details className="base-recovery">
        <summary>{t('recovery')}</summary>
        <div className="base-actions">
          <button onClick={() => setBackup(localBase.export())}>{t('export')}</button>
          <button
            onClick={() => {
              localBase.reload();
            }}
          >
            {t('reload')}
          </button>
          <button onClick={() => void localBase.retrySave()}>{t('retry')}</button>
        </div>
        <label>
          {t('backup')}
          <textarea value={backup} onChange={(e) => setBackup(e.target.value)} />
        </label>
        <button disabled={!backup.trim()} onClick={() => void localBase.restore(backup)}>
          {t('import')}
        </button>
      </details>
      {world.opened && (
        <ConsoleDialog
          title={baseCatalog.strings[locale][`area.${world.opened}`]!}
          close={t('close')}
          onClose={() => s.close()}
        >
          <p role="status">{error ?? t('save')}</p>
          <fieldset disabled={view.corrupt || view.conflict}>
            <Console
              key={world.opened}
              area={world.opened}
              state={state}
              locale={locale}
              session={s}
              onMission={onMission}
            />
          </fieldset>
        </ConsoleDialog>
      )}
    </main>
  );
}
import { GameModal } from '@da-hanh/ui';
function ConsoleDialog({
  title,
  close,
  onClose,
  children,
}: {
  title: string;
  close: string;
  onClose(): void;
  children: React.ReactNode;
}) {
  return (
    <GameModal open title={title} closeLabel={close} onClose={onClose}>
      <div className="base-console">{children}</div>
    </GameModal>
  );
}
function LoadedHub({ onExit, onMission }: { onExit(): void; onMission(invite: boolean): void }) {
  const locale = useUiStore((s) => s.locale),
    [session, setSession] = useState<BaseSession | null>(null),
    [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true,
      current: BaseSession | undefined;
    void BaseSession.load(() => void localBase.training())
      .then((s) => {
        if (!active) {
          s.dispose();
          return;
        }
        current = s;
        setSession(s);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      current?.dispose();
    };
  }, []);
  return session ? (
    <HubSession session={session} onExit={onExit} onMission={onMission} />
  ) : (
    <main className="base-hub">
      <p role="status">{baseTranslate(locale, failed ? 'failed' : 'loading')}</p>
      <button onClick={onExit}>{baseTranslate(locale, 'back')}</button>
    </main>
  );
}

export default function BaseHub(props: { onExit(): void; onMission(invite: boolean): void }) {
  const generation = useStore(localBase.store, (s) => s.generation);
  return <LoadedHub key={generation} {...props} />;
}
