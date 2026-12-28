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
import { GameModal } from '@da-hanh/ui';
import { mini2dConfig, mini2dStory } from '@da-hanh/content';
import type { MiniRelicKind, MiniResult, MiniStoryChapter, MiniStoryView } from '@da-hanh/shared';
import { MiniSession } from '../runtime/MiniSession';
import type { MiniSessionController } from '../contracts/MiniSession';
import { miniText, type MiniCopyKey } from '../i18n/mini2d';
import { useUiStore } from '../ui/store';
import { miniArt } from '../config/mini2d';
import { VirtualJoystick } from './VirtualJoystick';
import { createMiniStoryStore, type MiniStoryStore } from '../runtime/MiniStoryStore';
import { StoryShelf, StoryBriefing, StoryJournal, StoryHud, StoryDebrief } from './MiniStoryPanels';
import './mini2d.css';

const MiniScene = lazy(() => import('../rendering/MiniScene'));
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
function useCopy() {
  const locale = useUiStore((s) => s.locale);
  return (key: MiniCopyKey, values: Record<string, string | number> = {}) =>
    miniText(locale, key, values);
}
function time(seconds: number) {
  const n = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
}
function AtlasIcon({ kind, hero = false }: { kind?: MiniRelicKind; hero?: boolean }) {
  const column = kind === 'ticket' ? 1 : kind === 'cup' ? 2 : 0;
  return (
    <span
      className={hero ? 'mini-atlas mini-portrait' : 'mini-atlas mini-relic'}
      aria-hidden="true"
    >
      <img
        draggable={false}
        alt=""
        src={`${import.meta.env.BASE_URL}${hero ? miniArt.hero : miniArt.objects}`}
        style={{
          width: hero ? '400%' : '300%',
          height: hero ? '200%' : '300%',
          left: hero ? 0 : `${-column * 100}%`,
          top: hero ? 0 : '-200%',
        }}
      />
    </span>
  );
}
function Settings() {
  const t = useCopy(),
    locale = useUiStore((s) => s.locale),
    setLocale = useUiStore((s) => s.setLocale),
    prefs = useUiStore(),
    setPreferences = useUiStore((s) => s.setPreferences);
  return (
    <div className="mini-settings">
      <label>
        {t('language')}
        <select
          aria-label={t('language')}
          value={locale}
          onChange={(e) => setLocale(e.target.value === 'en' ? 'en' : 'vi')}
        >
          <option value="vi">Tiếng Việt</option>
          <option value="en">English</option>
        </select>
      </label>
      {(['reducedMotion', 'highContrast', 'captions'] as const).map((key, i) => (
        <label key={key}>
          <span>{t((['motion', 'contrast', 'captions'] as const)[i]!)}</span>
          <input
            type="checkbox"
            checked={prefs[key]}
            onChange={(e) => setPreferences({ [key]: e.target.checked })}
          />
        </label>
      ))}
      <label>
        {t('volume')}
        <input
          aria-label={t('volume')}
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={prefs.audioVolumes.master}
          onChange={(e) =>
            setPreferences({
              audioVolumes: { ...prefs.audioVolumes, master: Number(e.target.value) },
            })
          }
        />
      </label>
    </div>
  );
}
function Results({
  result,
  onReplay,
  onPrepare,
  storyStore,
  chapter,
  storyView,
  onNext,
}: {
  storyStore: MiniStoryStore;
  chapter: MiniStoryChapter;
  storyView: MiniStoryView;
  onNext(id: string): void;
  result: MiniResult;
  onReplay(): void;
  onPrepare(): void;
}) {
  const t = useCopy();
  const [journal, setJournal] = useState(false);
  return (
    <main
      className="mini-game mini-result"
      data-testid="mini2d-results"
      data-outcome={result.outcome}
    >
      <div
        className="mini-backdrop"
        style={{ backgroundImage: `url(${import.meta.env.BASE_URL}${miniArt.background})` }}
      />
      <section className="mini-paper mini-result-card">
        <p className="mini-eyebrow">{t('results')}</p>
        <div className="mini-result-seal" aria-hidden="true">
          {result.outcome === 'success' ? '✦' : result.outcome === 'withdrawn' ? '✓' : '☾'}
        </div>
        <h1>{t(result.outcome)}</h1>
        <StoryDebrief store={storyStore} chapter={chapter} result={result} onNext={onNext} />
        <div className="mini-result-loot">
          {result.items.map((kind, i) => (
            <AtlasIcon key={i} kind={kind} />
          ))}
        </div>
        <dl>
          <div>
            <dt>{t('score')}</dt>
            <dd data-testid="mini2d-score">{result.value}</dd>
          </div>
          <div>
            <dt>{t('elapsed')}</dt>
            <dd>{time(result.seconds)}</dd>
          </div>
        </dl>
        <button className="mini-primary" onClick={onReplay}>
          {t('replay')} <span aria-hidden="true">↗</span>
        </button>
        <button className="mini-text-button" onClick={onPrepare}>
          {t('newShift')}
        </button>
        <button className="mini-text-button" onClick={() => setJournal(true)}>
          {t('journal')}
        </button>
      </section>
      <StoryJournal
        store={storyStore}
        view={storyView}
        open={journal}
        onClose={() => setJournal(false)}
      />
    </main>
  );
}
function Play({
  session,
  onReplay,
  onPrepare,
  storyStore,
  chapter,
  onNext,
}: {
  session: MiniSessionController;
  storyStore: MiniStoryStore;
  chapter: MiniStoryChapter;
  onNext(id: string): void;
  onReplay(): void;
  onPrepare(): void;
}) {
  const view = useStore(session.store),
    t = useCopy();
  const [journal, setJournal] = useState(false);
  const preferences = useUiStore(),
    { bindings, captions, reducedMotion, reducedFlashes } = preferences;
  const systemMotion =
    typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  useEffect(() => {
    const pause = () => session.pause(true);
    const key = (e: KeyboardEvent) => {
      if (
        e.code === 'Escape' &&
        !e.repeat &&
        !e.defaultPrevented &&
        !document.querySelector('dialog[open]')
      ) {
        e.preventDefault();
        session.pause(!session.store.getState().paused);
      }
    };
    window.addEventListener('blur', pause);
    window.addEventListener('resize', pause);
    document.addEventListener('visibilitychange', pause);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('blur', pause);
      window.removeEventListener('resize', pause);
      document.removeEventListener('visibilitychange', pause);
      window.removeEventListener('keydown', key);
    };
  }, [session]);
  useEffect(() => {
    if (!view.ready || view.paused || view.result) return;
    const id = requestAnimationFrame(() => session.input.focus());
    return () => cancelAnimationFrame(id);
  }, [session, view.ready, view.paused, view.result]);
  useEffect(() => {
    if (view.result) {
      storyStore.getState().remember(view.story);
      session.dispose();
    }
  }, [session, view.result, view.story, storyStore]);
  if (view.result)
    return (
      <Results
        result={view.result}
        onReplay={onReplay}
        onPrepare={onPrepare}
        storyStore={storyStore}
        chapter={chapter}
        storyView={view.story}
        onNext={onNext}
      />
    );
  if (view.error)
    return (
      <main className="mini-game mini-error" role="alert">
        <section className="mini-paper">
          <h1>{t('error')}</h1>
          <button className="mini-primary" onClick={onReplay}>
            {t('retry')}
          </button>
          <button onClick={onPrepare}>{t('cancel')}</button>
        </section>
      </main>
    );
  const keyLabel = (action: keyof typeof bindings) =>
    (bindings[action][0] ?? '').replace(/^(Key|Arrow)/, '').replace('ShiftLeft', 'Shift');
  const command = (action: 'interact' | 'use') => {
    session.input.command(action);
    session.input.focus();
  };
  return (
    <main
      className={`mini-game mini-play ${preferences.highContrast ? 'mini-contrast' : ''}`}
      data-testid="mini2d-run"
      data-position={`${view.position.x.toFixed(1)},${view.position.y.toFixed(1)}`}
      data-state={!view.ready ? 'loading' : view.paused ? 'paused' : 'playing'}
      data-hidden={String(view.hidden)}
      data-light={String(view.light)}
    >
      <div className="mini-viewport">
        <SceneBoundary onFailure={session.fail}>
          <Suspense fallback={null}>
            <MiniScene
              run={session.run}
              onFrame={session.tick}
              onReady={session.attach}
              onMove={session.moveTo}
              onFailure={session.fail}
              reducedMotion={reducedMotion || systemMotion}
              reducedFlashes={reducedFlashes}
              label={t('view')}
              loading={t('loading')}
            />
          </Suspense>
        </SceneBoundary>
      </div>
      {!view.ready && (
        <div className="mini-loading" role="status">
          {t('loading')}
        </div>
      )}
      <header className="mini-hud">
        <section className="mini-profile" aria-label={t('hero')}>
          <AtlasIcon hero />
          <div>
            <strong>{t('hero')}</strong>
            <div
              className="mini-hearts"
              aria-label={`${t('health')}: ${view.hp}/${mini2dConfig.health}`}
              data-testid="mini2d-health"
            >
              {Array.from({ length: mini2dConfig.health }, (_, i) => (
                <span key={i} className={i < view.hp ? '' : 'is-empty'} aria-hidden="true">
                  ♥
                </span>
              ))}
            </div>
            <meter aria-label={t('stamina')} min={0} max={100} value={view.stamina} />
          </div>
        </section>
        <div className="mini-clock" role="timer" aria-label={t('time')} data-testid="mini2d-timer">
          {time(view.remaining)}
        </div>
        <div className="mini-hud-buttons">
          <button
            aria-label={t(view.audio ? 'soundOff' : 'soundOn')}
            aria-pressed={view.audio}
            onClick={session.toggleAudio}
          >
            ♫
          </button>
          <button aria-label={t('pause')} onClick={() => session.pause(true)}>
            Ⅱ
          </button>
        </div>
      </header>
      <div className="mini-objective">
        <span aria-hidden="true">{view.bag.length >= mini2dConfig.slots ? '✓' : '◇'}</span>
        <strong>
          {view.bag.length >= mini2dConfig.slots
            ? view.bag.some((i) => i.kind === chapter.requiredRelic)
              ? t('readyExit')
              : t('needEvidence', { relic: t(chapter.requiredRelic) })
            : t('objective', { count: mini2dConfig.slots })}
        </strong>
        <span data-testid="mini2d-count">
          {view.bag.length}/{mini2dConfig.slots}
        </span>
        <small className="mini-story-required" data-testid="mini2d-required">
          {t('evidenceTarget', { relic: t(chapter.requiredRelic) })}{' '}
          {view.bag.some((i) => i.kind === chapter.requiredRelic) ? '✓' : '◇'}
        </small>
      </div>
      <StoryHud
        chapter={chapter}
        view={view.story}
        onJournal={() => {
          session.pause(true);
          setJournal(true);
        }}
      />
      <p className={`mini-danger ${view.danger ? 'is-alert' : ''}`} role="status">
        {view.danger ? '!' : '◌'} {t(view.danger ? 'danger' : 'calm')}
      </p>
      <div className="mini-interaction">
        {view.hidden && <p>{t('hidden', { seconds: Math.ceil(view.hideLeft) })}</p>}
        {view.prompt && (
          <button className="mini-context-button" onClick={() => command('interact')}>
            {t(view.prompt)} <kbd>{keyLabel('interact')}</kbd>
          </button>
        )}
        {view.extraction > 0 && (
          <progress aria-label={t('extracting')} max={1} value={view.extraction} />
        )}
        {captions && (
          <p className="mini-caption" role="status" data-testid="mini2d-notice">
            {t(view.notice, { seconds: Math.ceil(view.hideLeft) })}
          </p>
        )}
        {view.early && (
          <div className="mini-early">
            <p>{t('early')}</p>
            <button onClick={() => session.confirmEarly(true)}>{t('confirm')}</button>
            <button onClick={() => session.confirmEarly(false)}>{t('continue')}</button>
          </div>
        )}
      </div>
      <ol className="mini-bag" aria-label={t('bag')}>
        {Array.from({ length: mini2dConfig.slots }, (_, i) => {
          const item = view.bag[i];
          return (
            <li key={i} title={item ? t(`${item.kind}Hint`) : t('empty')}>
              {item ? (
                <>
                  <AtlasIcon kind={item.kind} />
                  <button
                    aria-label={`${t('drop')} ${t(item.kind)}`}
                    onClick={() => session.drop(item.id)}
                    disabled={view.paused || view.hidden || view.extraction > 0}
                  >
                    ×
                  </button>
                  <small>{t(item.kind)}</small>
                </>
              ) : (
                <span aria-label={t('empty')}>{i + 1}</span>
              )}
            </li>
          );
        })}
      </ol>
      <p className="mini-key-hint">
        {t('controls', {
          move: 'WASD / ↑↓←→',
          interact: keyLabel('interact'),
          sprint: keyLabel('sprint'),
        })}
      </p>
      <div className="mini-touch-move">
        <VirtualJoystick
          input={session.input}
          label={t('joystick')}
          disabled={view.paused || view.hidden}
        />
      </div>
      <div className="mini-touch-actions">
        <button
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            session.input.press(e.pointerId, 'sprint');
          }}
          onPointerUp={(e) => session.input.release(e.pointerId)}
          onPointerCancel={(e) => session.input.release(e.pointerId)}
          onLostPointerCapture={(e) => session.input.release(e.pointerId)}
          disabled={view.paused || view.hidden}
        >
          {t('sprint')}
        </button>
        <button onClick={() => command('use')} aria-pressed={view.light}>
          {t('light')} {view.light ? '●' : '○'}
        </button>
        <button
          className="mini-touch-interact"
          onClick={() => command('interact')}
          disabled={!view.prompt || view.paused}
        >
          {t(view.prompt ?? 'interact')}
        </button>
      </div>
      <GameModal
        open={view.paused && !journal}
        title={t('paused')}
        closeLabel={t('close')}
        onClose={() => session.pause(false)}
      >
        <div className="mini-pause-content">
          <p>{t('miniGuide')}</p>
          <Settings />
          <button onClick={() => setJournal(true)}>{t('journal')}</button>
          <button className="mini-primary" onClick={() => session.pause(false)}>
            {t('resume')}
          </button>
          <p>{t('leaveHint')}</p>
          <button className="mini-text-button" onClick={session.abandon}>
            {t('leave')}
          </button>
        </div>
      </GameModal>
      <StoryJournal
        store={storyStore}
        view={view.story}
        open={journal}
        onClose={() => setJournal(false)}
      />
    </main>
  );
}
export default function MiniGame2D({ onExit }: { onExit?: () => void }) {
  const t = useCopy(),
    locale = useUiStore((s) => s.locale),
    setLocale = useUiStore((s) => s.setLocale);
  const [storyStore] = useState(createMiniStoryStore);
  const storyState = useStore(storyStore);
  const chapter = mini2dStory.chapters.find((c) => c.id === storyState.chapterId)!;
  const [journal, setJournal] = useState(false);
  const [playing, setPlaying] = useState(false),
    [attempt, setAttempt] = useState(0),
    [seed, setSeed] = useState('ca-dau-tien'),
    [settings, setSettings] = useState(false),
    [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState<{ session: MiniSessionController; attempt: number } | null>(
    null,
  );
  useEffect(() => {
    if (!playing) return;
    const abort = new AbortController();
    let current: MiniSession | undefined;
    void MiniSession.load(
      seed.trim(),
      useUiStore.getState().bindings,
      abort.signal,
      mini2dConfig,
      chapter,
    )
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
  }, [playing, attempt, seed, chapter]);
  const replay = useCallback(() => {
    setFailed(false);
    setAttempt((a) => a + 1);
  }, []);
  if (playing) {
    if (failed)
      return (
        <main className="mini-game mini-error" role="alert">
          <section className="mini-paper">
            <h1>{t('error')}</h1>
            <button className="mini-primary" onClick={replay}>
              {t('retry')}
            </button>
            <button onClick={() => setPlaying(false)}>{t('cancel')}</button>
          </section>
        </main>
      );
    return loaded?.attempt === attempt ? (
      <Play
        session={loaded.session}
        storyStore={storyStore}
        chapter={chapter}
        onNext={(id) => {
          storyStore.getState().select(id);
          setPlaying(false);
          setSeed(crypto.randomUUID().slice(0, 8));
        }}
        onReplay={replay}
        onPrepare={() => {
          setPlaying(false);
          setSeed(crypto.randomUUID().slice(0, 8));
        }}
      />
    ) : (
      <main className="mini-game mini-loading" role="status">
        {t('loading')}
      </main>
    );
  }
  return (
    <main className="mini-game mini-intro">
      <div
        className="mini-backdrop"
        style={{ backgroundImage: `url(${import.meta.env.BASE_URL}${miniArt.background})` }}
      />
      <header className="mini-intro-header">
        <span>{t('station')}</span>
        <div>
          <button onClick={() => setJournal(true)}>{t('journal')}</button>
          <button onClick={() => setSettings(true)}>{t('settings')}</button>
          <select
            aria-label={t('language')}
            value={locale}
            onChange={(e) => setLocale(e.target.value === 'en' ? 'en' : 'vi')}
          >
            <option value="vi">VI</option>
            <option value="en">EN</option>
          </select>
        </div>
      </header>
      <section className="mini-intro-card">
        <p className="mini-eyebrow">
          {t('caseNumber', {
            number: String(mini2dStory.chapters.indexOf(chapter) + 1).padStart(2, '0'),
          })}{' '}
          · {chapter.title[locale]}
        </p>
        <h1>{t('title')}</h1>
        <p className="mini-subtitle">{t('subtitle')}</p>
        <p className="mini-hook">{chapter.hook[locale]}</p>
        <StoryBriefing chapter={chapter} />
        <div className="mini-chips">
          <span>{t('solo')}</span>
          <span>{t('duration')}</span>
          <span>{t('goal')}</span>
        </div>
        <button
          className="mini-primary"
          onClick={() => {
            setFailed(false);
            setAttempt((a) => a + 1);
            setPlaying(true);
          }}
        >
          {t('start')} <span aria-hidden="true">↗</span>
        </button>
        <StoryShelf store={storyStore} />
        <p className="mini-intro-guide">{t('guide')}</p>
        <details className="mini-seed">
          <summary>{t('seed')}</summary>
          <label>
            {t('seedHelp')}
            <input
              value={seed}
              maxLength={64}
              aria-label={t('seed')}
              onChange={(e) => setSeed(e.target.value.trim() || 'ca-dau-tien')}
            />
          </label>
        </details>
        {onExit && (
          <button className="mini-text-button" onClick={onExit}>
            {t('back')}
          </button>
        )}
      </section>
      <aside className="mini-hero-card">
        <AtlasIcon hero />
        <div>
          <strong>{t('hero')}</strong>
          <span>{t('role')}</span>
        </div>
      </aside>
      <StoryJournal store={storyStore} open={journal} onClose={() => setJournal(false)} />
      <footer className="mini-intro-footer">{t('scope')}</footer>
      <GameModal
        open={settings}
        title={t('settings')}
        closeLabel={t('close')}
        onClose={() => setSettings(false)}
      >
        <div className="mini-pause-content">
          <Settings />
        </div>
      </GameModal>
    </main>
  );
}
