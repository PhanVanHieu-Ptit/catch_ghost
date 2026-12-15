import { useEffect, useState } from 'react';
import { useStore } from 'zustand';
import { GameButton } from '@da-hanh/ui';
import { anomalyLabSite } from '@da-hanh/content';
import type { AnomalyContext } from '@da-hanh/shared';
import { AnomalySession } from '@/runtime/AnomalySession';
import { anomalyTranslate, type AnomalyKey } from '@/i18n/anomaly';
import { useUiStore } from '@/ui/store';
import { AnomalyHud } from './AnomalyHud';
import './anomaly.css';

export function AnomalyPractice({ session, onExit }: { session: AnomalySession; onExit(): void }) {
  const locale = useUiStore((s) => s.locale),
    t = (key: AnomalyKey) => anomalyTranslate(locale, key);
  const s = useStore(session.store);
  const [notice, setNotice] = useState<string>('');
  const act = (fn: () => boolean) => setNotice(fn() ? '' : t('invalid'));
  const busy = s.paused || s.anomaly.ended;
  const adjacent = s.links.flatMap((e) =>
    e.from === s.room ? [e.to] : e.to === s.room ? [e.from] : [],
  );
  return (
    <main className="anomaly-lab">
      <header>
        <h1>{t('title')}</h1>
        <GameButton onClick={onExit}>{t('restart')}</GameButton>
      </header>
      <AnomalyHud snapshot={s.anomaly} />
      <div className="dh-actions">
        <GameButton onClick={() => session.setPaused(!s.paused)} disabled={s.anomaly.ended}>
          {t(s.paused ? 'resume' : 'pause')}
        </GameButton>
        <output data-testid="anomaly-clock">{s.anomaly.time.toFixed(1)} s</output>
      </div>
      <section className="anomaly-workspace">
        <div>
          <svg viewBox="0 0 100 70" role="img" aria-label={t('move')}>
            {s.links.map((e) => {
              const a = anomalyLabSite.rooms.find((r) => r.id === e.from)!,
                b = anomalyLabSite.rooms.find((r) => r.id === e.to)!;
              return (
                <line
                  key={e.id}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke="currentColor"
                  strokeWidth=".7"
                />
              );
            })}
            {anomalyLabSite.rooms
              .filter((r) => !r.secret || s.links.some((e) => e.to === r.id))
              .map((r) => (
                <g key={r.id}>
                  <rect
                    x={r.x - 6}
                    y={r.y - 6}
                    width={12}
                    height={12}
                    rx={1}
                    fill={r.id === s.room ? '#a9deca' : '#243d43'}
                    stroke="currentColor"
                    strokeWidth=".4"
                  />
                  <text x={r.x} y={r.y + 11} textAnchor="middle" fill="currentColor" fontSize="2.3">
                    {t(`room${r.id}` as AnomalyKey)}
                  </text>
                  {s.effects.some((e) => e.type === 'falseLight' && e.target === r.id) && (
                    <circle cx={r.x} cy={r.y} r={2} fill="#d6ad71" />
                  )}
                  {s.effects.some((e) => e.type === 'powerOutage' && e.target === r.id) && (
                    <text x={r.x} y={r.y + 1} textAnchor="middle" fontSize={4}>
                      ◇
                    </text>
                  )}
                </g>
              ))}
          </svg>
          <p>
            {t('current')}:{' '}
            <strong data-testid="anomaly-room">{t(`room${s.room}` as AnomalyKey)}</strong> ·{' '}
            {t('topology')}: {s.topology}
          </p>
          <div className="dh-actions">
            {[...new Set(adjacent)].map((room) => (
              <GameButton key={room} disabled={busy} onClick={() => act(() => session.move(room))}>
                {t(`room${room}` as AnomalyKey)}
              </GameButton>
            ))}
          </div>
          <div className="dh-actions">
            <GameButton
              disabled={busy || s.collected || s.room !== 'archive'}
              onClick={() => act(() => session.collect())}
            >
              {t('collect')}
            </GameButton>
            <GameButton
              disabled={busy || s.awake || s.room !== 'archive'}
              onClick={() => act(() => session.wake())}
            >
              {t('wake')}
            </GameButton>
            <GameButton
              disabled={
                busy ||
                s.anchors.includes(s.room) ||
                !anomalyLabSite.rooms.some((r) => r.id === s.room && r.anchor)
              }
              onClick={() => act(() => session.anchor())}
            >
              {t('anchor')}
            </GameButton>
            <GameButton
              disabled={busy}
              onClick={() => {
                const result = session.world.scan(s.room);
                setNotice(
                  result === null
                    ? t('interference')
                    : result.length
                      ? result.join(', ')
                      : t('scanEmpty'),
                );
              }}
            >
              {t('scan')}
            </GameButton>
          </div>
          <p role="status">{s.paused ? t('paused') : notice}</p>
          <p>
            {t('light')}: {s.light.toFixed(2)} · {t('load')}: {s.weight.toFixed(1)} kg ·{' '}
            {t('hearing')}: {s.hearing.toFixed(1)}
          </p>
          <details>
            <summary>{t('diagnostic')}</summary>
            <GameButton disabled={busy} onClick={() => act(() => session.environmentPulse())}>
              {t('sourceTest')}
            </GameButton>
          </details>
        </div>
        <section>
          <h2>{t('history')}</h2>
          <p>
            {t('budget')}:{' '}
            <output data-testid="anomaly-budget">{s.anomaly.budget.toFixed(2)}</output> ·{' '}
            {s.anomaly.seed} / {s.anomaly.configVersion}
          </p>
          <ol className="anomaly-history">
            {s.anomaly.history
              .slice(-16)
              .reverse()
              .map((e, i) => (
                <li key={`${e.id}/${e.result}/${i}`}>
                  {e.at.toFixed(1)} · {t(e.type)} · {t(e.result)}
                </li>
              ))}
          </ol>
        </section>
      </section>
      <p className="anomaly-scope">{t('scope')}</p>
    </main>
  );
}
function Running({
  seed,
  context,
  initial,
  onExit,
}: {
  seed: string;
  context: AnomalyContext;
  initial: number;
  onExit(): void;
}) {
  const [session, setSession] = useState<AnomalySession | null>(null);
  useEffect(() => {
    const current = new AnomalySession(seed, context, initial);
    let frame = 0,
      last = performance.now(),
      initialized = false;
    const run = (now: number) => {
      if (!initialized) {
        initialized = true;
        setSession(current);
      }
      if (!document.hidden) current.advance((now - last) / 1000);
      last = now;
      frame = requestAnimationFrame(run);
    };
    const visibility = () => {
      last = performance.now();
    };
    document.addEventListener('visibilitychange', visibility);
    frame = requestAnimationFrame(run);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', visibility);
      current.dispose();
    };
  }, [seed, context, initial]);
  return session && <AnomalyPractice session={session} onExit={onExit} />;
}
export default function AnomalyLab({ onExit }: { onExit(): void }) {
  const locale = useUiStore((s) => s.locale),
    t = (key: AnomalyKey) => anomalyTranslate(locale, key);
  const [seed, setSeed] = useState('tram-13'),
    [initial, setInitial] = useState(0);
  const [context, setContext] = useState<AnomalyContext>({
    difficulty: 'standard',
    players: 1,
    progress: 0,
  });
  const [running, setRunning] = useState(false);
  if (running)
    return (
      <Running seed={seed} context={context} initial={initial} onExit={() => setRunning(false)} />
    );
  return (
    <main className="anomaly-lab">
      <header>
        <h1>{t('title')}</h1>
        <GameButton onClick={onExit}>{t('back')}</GameButton>
      </header>
      <p>{t('intro')}</p>
      <form
        className="anomaly-config"
        onSubmit={(e) => {
          e.preventDefault();
          if (seed.trim()) setRunning(true);
        }}
      >
        <label>
          {t('seed')}
          <input required maxLength={128} value={seed} onChange={(e) => setSeed(e.target.value)} />
        </label>
        <label>
          {t('difficulty')}
          <select
            value={context.difficulty}
            onChange={(e) =>
              setContext({ ...context, difficulty: e.target.value as AnomalyContext['difficulty'] })
            }
          >
            {(['guided', 'standard', 'unstable'] as const).map((v) => (
              <option key={v} value={v}>
                {t(v)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('players')}
          <select
            value={context.players}
            onChange={(e) => setContext({ ...context, players: Number(e.target.value) })}
          >
            {[1, 2, 3, 4].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          {t('initial')}
          <select value={initial} onChange={(e) => setInitial(Number(e.target.value))}>
            {[0, 25, 50, 75, 95].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <GameButton type="submit" disabled={!seed.trim()}>
          {t('start')}
        </GameButton>
      </form>
      <p>{t('scope')}</p>
    </main>
  );
}
