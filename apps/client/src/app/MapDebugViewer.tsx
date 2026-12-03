import { lazy, Suspense, useEffect, useState } from 'react';
import {
  findNavigationPath,
  generateMap,
  MapGenerationError,
  MapValidator,
} from '@da-hanh/game-core';
import { stationZeroKit } from '@da-hanh/content';
import type { GeneratedMap, MapSeed, SpawnPoint } from '@da-hanh/shared';
import { GameButton } from '@da-hanh/ui';
import { translate, type MessageKey } from '@/i18n';
import { useUiStore } from '@/ui/store';
import './map-debug.css';

const MapPreview = lazy(() => import('@/rendering/MapPreview'));
const kit = stationZeroKit;
const validator = new MapValidator(kit);
const roomKeys: Record<string, MessageKey> = {
  hall: 'mapAreaHall',
  ticket: 'mapAreaTicket',
  waiting: 'mapAreaWaiting',
  baggage: 'mapAreaBaggage',
  control: 'mapAreaControl',
  platform: 'mapAreaPlatform',
  tunnel: 'mapAreaTunnel',
  secret: 'mapAreaSecret',
  extraction: 'mapAreaExtraction',
};
const contentKeys: Record<string, MessageKey> = {
  'artifact.shift-bell': 'mapArtifactBell',
  'artifact.platform-clock': 'mapArtifactClock',
  'artifact.return-ticket': 'mapArtifactTicket',
  'spirit.last-passenger': 'mapSpiritPassenger',
  'spirit.signal-keeper': 'mapSpiritKeeper',
  'event.empty-announcement': 'mapEventAnnouncement',
  'event.cold-draft': 'mapEventDraft',
  'event.delayed-signal': 'mapEventSignal',
};
const kindKeys: Record<SpawnPoint['kind'], MessageKey> = {
  player: 'mapPlayer',
  loot: 'mapLoot',
  ghost: 'mapGhost',
  event: 'mapEvent',
  extraction: 'mapExtraction',
};
function initialSeed(): MapSeed {
  const p = new URLSearchParams(location.hash.slice(1));
  return {
    value: p.get('map') ?? 'ga-0/ca-dem-13',
    algorithmVersion: Number(p.get('algorithm') ?? 1),
    kitId: p.get('kit') ?? kit.id,
    kitVersion: p.get('version') ?? kit.version,
  };
}
function build(seed: string | MapSeed): { map: GeneratedMap | null; error: string | null } {
  try {
    return { map: generateMap(kit, seed), error: null };
  } catch (e) {
    return {
      map: null,
      error:
        e instanceof MapGenerationError
          ? e.report.issues.map((i) => `${i.code}: ${i.subject}`).join(' · ')
          : 'mapInvalidSeed',
    };
  }
}
function hashLink(map: GeneratedMap): string {
  return (
    '#' +
    new URLSearchParams({
      map: map.seed.value,
      algorithm: String(map.seed.algorithmVersion),
      kit: map.seed.kitId,
      version: map.seed.kitVersion,
    }).toString()
  );
}
export default function MapDebugViewer({ onExit }: { onExit(): void }) {
  const locale = useUiStore((s) => s.locale);
  const t = (key: MessageKey) => translate(locale, key);
  const [result, setResult] = useState(() => build(initialSeed()));
  const [seed, setSeed] = useState(() => initialSeed().value);
  const [selected, setSelected] = useState('room-0');
  const [mode, setMode] = useState<'2d' | '3d'>('2d');
  useEffect(() => {
    const syncMapLink = () => {
      if (!new URLSearchParams(location.hash.slice(1)).has('map')) return;
      const descriptor = initialSeed();
      setSeed(descriptor.value);
      setResult(build(descriptor));
      setSelected('room-0');
    };
    window.addEventListener('hashchange', syncMapLink);
    return () => window.removeEventListener('hashchange', syncMapLink);
  }, []);
  const [layers, setLayers] = useState({
    navigation: true,
    spawns: true,
    colliders: false,
    route: true,
  });
  const map = result.map;
  const generate = (value: string) => {
    const next = build(value);
    setResult(next);
    setSelected('room-0');
    if (next.map) history.replaceState(null, '', hashLink(next.map));
  };
  const download = () => {
    if (!map) return;
    const url = URL.createObjectURL(
      new Blob([JSON.stringify({ map, validation: validator.validate(map) }, null, 2)], {
        type: 'application/json',
      }),
    );
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `station-zero-${map.hash}.json`;
    anchor.click();
    // Navigation is queued by the browser before the temporary resource is released.
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };
  const report = map ? validator.validate(map) : null;
  const route =
    map && layers.route
      ? (findNavigationPath(map.navigation, map.playerSpawn.id, map.extraction.id) ?? [])
      : [];
  const room = map?.rooms.find((r) => r.id === selected);
  const points = map
    ? [map.playerSpawn, ...map.loot, ...map.ghosts, ...map.events, map.extraction]
    : [];
  const half = kit.cellSize / 2;
  const minX = map ? Math.min(...map.rooms.map((r) => r.position.x)) - half - 2 : 0;
  const minZ = map ? Math.min(...map.rooms.map((r) => r.position.z)) - half - 2 : 0;
  const width = map ? Math.max(...map.rooms.map((r) => r.position.x)) + half + 2 - minX : 1;
  const height = map ? Math.max(...map.rooms.map((r) => r.position.z)) + half + 2 - minZ : 1;
  return (
    <main className="map-debug">
      <header>
        <div>
          <p className="dh-eyebrow">DA HANH / MAP LAB</p>
          <h1>{t('mapStationZero')}</h1>
          <p>{t('mapDescription')}</p>
        </div>
        <GameButton
          onClick={() => {
            history.replaceState(null, '', location.pathname + location.search);
            onExit();
          }}
        >
          {t('mapBack')}
        </GameButton>
      </header>
      <form
        className="map-toolbar"
        onSubmit={(e) => {
          e.preventDefault();
          generate(seed);
        }}
      >
        <label>
          {t('mapSeed')}
          <input
            aria-label={t('mapSeed')}
            value={seed}
            maxLength={128}
            onChange={(e) => setSeed(e.target.value)}
          />
        </label>
        <GameButton type="submit" variant="primary">
          {t('mapGenerate')}
        </GameButton>
        <GameButton
          type="button"
          onClick={() => {
            const value = crypto.randomUUID();
            setSeed(value);
            generate(value);
          }}
        >
          {t('mapRandom')}
        </GameButton>
        {map && (
          <>
            <a className="map-link" href={hashLink(map)}>
              {t('mapShare')}
            </a>
            <GameButton type="button" onClick={download}>
              {t('mapExport')}
            </GameButton>
          </>
        )}
      </form>
      {result.error && (
        <div role="alert">
          <strong>{t('mapFailed')}</strong>
          <p>{result.error === 'mapInvalidSeed' ? t('mapInvalidSeed') : result.error}</p>
        </div>
      )}
      {map && (
        <>
          <div className="map-summary" role="status">
            <strong>{t('mapValid')}</strong>
            <span>
              {map.rooms.length} {t('mapRooms')} / {map.connections.length} {t('mapDoors')}
            </span>
            <span>
              {t('mapAttempt')}: {map.attempt + 1}
              {map.fallback ? ` · ${t('mapFallback')}` : ''}
            </span>
            <span>
              {t('mapLayoutHash')}: <code data-testid="map-layout-hash">{map.layoutHash}</code>
            </span>
            <span>
              {t('mapHash')}: <code data-testid="map-hash">{map.hash}</code>
            </span>
          </div>
          <div className="map-controls">
            <GameButton aria-pressed={mode === '2d'} onClick={() => setMode('2d')}>
              {t('mapPlan')}
            </GameButton>
            <GameButton aria-pressed={mode === '3d'} onClick={() => setMode('3d')}>
              {t('mapThree')}
            </GameButton>
            {(['navigation', 'spawns', 'colliders', 'route'] as const).map((key, i) => (
              <label key={key}>
                <input
                  type="checkbox"
                  checked={layers[key]}
                  onChange={(e) => setLayers({ ...layers, [key]: e.target.checked })}
                />
                {t((['mapNavigation', 'mapSpawns', 'mapColliders', 'mapRoute'] as const)[i]!)}
              </label>
            ))}
          </div>
          <div className="map-workspace">
            <section className="map-stage" aria-label={t(mode === '2d' ? 'mapPlan' : 'mapThree')}>
              {mode === '3d' ? (
                <Suspense fallback={<p role="status">{t('engineLoading')}</p>}>
                  <MapPreview
                    key={map.hash}
                    map={map}
                    selected={selected}
                    navigation={layers.navigation}
                    spawns={layers.spawns}
                    colliders={layers.colliders}
                    route={route}
                    failureMessage={t('mapWebGL')}
                  />
                </Suspense>
              ) : (
                <svg
                  viewBox={`${minX} ${minZ} ${width} ${height}`}
                  role="img"
                  aria-label={t('mapPlan')}
                >
                  {map.rooms.map((r, i) => (
                    <g key={r.id}>
                      <rect
                        x={r.position.x - half + 0.15}
                        y={r.position.z - half + 0.15}
                        width={kit.cellSize - 0.3}
                        height={kit.cellSize - 0.3}
                        className={selected === r.id ? 'map-room selected' : 'map-room'}
                      />
                      <text x={r.position.x} y={r.position.z - 3.8} className="map-room-label">
                        {i + 1}. {t(roomKeys[r.area]!)}
                      </text>
                    </g>
                  ))}
                  {map.colliders
                    .filter(
                      (c) =>
                        c.kind !== 'floor' && c.position.y - c.size.y / 2 < kit.tuning.agentHeight,
                    )
                    .map((c) => (
                      <rect
                        key={c.id}
                        x={c.position.x - c.size.x / 2}
                        y={c.position.z - c.size.z / 2}
                        width={c.size.x}
                        height={c.size.z}
                        className={layers.colliders ? 'map-collider' : 'map-wall'}
                      />
                    ))}
                  {layers.navigation &&
                    map.navigation.edges.map((e, i) => {
                      const a = map.navigation.nodes.find((n) => n.id === e.from)!,
                        b = map.navigation.nodes.find((n) => n.id === e.to)!;
                      return (
                        <line
                          key={i}
                          x1={a.position.x}
                          y1={a.position.z}
                          x2={b.position.x}
                          y2={b.position.z}
                          className="map-nav"
                        />
                      );
                    })}
                  {route.length > 1 && (
                    <polyline
                      points={route
                        .map((id) => {
                          const n = map.navigation.nodes.find((n) => n.id === id)!;
                          return `${n.position.x},${n.position.z}`;
                        })
                        .join(' ')}
                      className="map-route"
                    />
                  )}
                  {layers.spawns &&
                    points.map((s) => (
                      <g key={s.id}>
                        <circle
                          cx={s.position.x}
                          cy={s.position.z}
                          r={s.radius}
                          className={`map-spawn map-${s.kind}`}
                        />
                        <text
                          x={s.position.x + 1}
                          y={s.position.z + 0.35}
                          className="map-marker-label"
                        >
                          {s.kind === 'player'
                            ? 'P'
                            : s.kind === 'loot'
                              ? 'L'
                              : s.kind === 'ghost'
                                ? 'G'
                                : s.kind === 'event'
                                  ? 'E'
                                  : 'X'}
                        </text>
                      </g>
                    ))}
                </svg>
              )}
            </section>
            <aside className="map-sidebar">
              <h2>{t('mapRooms')}</h2>
              <div className="map-room-list">
                {map.rooms.map((r, i) => (
                  <button
                    key={r.id}
                    aria-pressed={selected === r.id}
                    onClick={() => setSelected(r.id)}
                  >
                    <span>{String(i + 1).padStart(2, '0')}</span>
                    {t(roomKeys[r.area]!)}
                  </button>
                ))}
              </div>
              {room && (
                <section className="map-room-detail">
                  <h3>{t(roomKeys[room.area]!)}</h3>
                  <code>
                    {room.definitionId} / {room.rotation * 90}° / ({room.position.x},{' '}
                    {room.position.z})
                  </code>
                  <h4>{t('mapSockets')}</h4>
                  {points.filter((s) => s.roomId === selected).length === 0 && (
                    <p>{t('mapNoSockets')}</p>
                  )}
                  {points
                    .filter((s) => s.roomId === selected)
                    .map((s) => (
                      <p key={s.id}>
                        <strong>{t(kindKeys[s.kind])}</strong>
                        {'contentId' in s && typeof s.contentId === 'string'
                          ? ` · ${t(contentKeys[s.contentId]!)}`
                          : ''}
                        {'atSeconds' in s && typeof s.atSeconds === 'number'
                          ? ` · ${s.atSeconds.toFixed(1)}s`
                          : ''}
                        <br />
                        <code>{s.id}</code>
                      </p>
                    ))}
                </section>
              )}
            </aside>
          </div>
          <div className="map-legend">
            {(['player', 'loot', 'ghost', 'event', 'extraction'] as const).map((kind, i) => (
              <span key={kind}>
                <i className={`map-spawn map-${kind}`} />
                {['P', 'L', 'G', 'E', 'X'][i]} · {t(kindKeys[kind])}
              </span>
            ))}
          </div>
          <details className="map-report">
            <summary>
              {t('mapValidation')} · {report?.valid ? t('mapValid') : t('mapFailed')}
            </summary>
            <p>{t('mapChecks')}</p>
            <pre>
              {JSON.stringify(
                { seed: map.seed, attempt: map.attempt, fallback: map.fallback, report },
                null,
                2,
              )}
            </pre>
          </details>
        </>
      )}
    </main>
  );
}
