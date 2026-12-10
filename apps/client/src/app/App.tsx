import { economyTranslate } from '@/i18n/economy';
import { localBase } from '@/runtime/BaseController';
import { baseTranslate } from '@/i18n/base';
import { useStore } from 'zustand';
import { localCharacters } from '@/runtime/CharacterProgression';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { Logger } from '@da-hanh/shared';
import {
  ConfirmDialog,
  EmptyState,
  EquipmentSlot,
  ErrorState,
  GameButton,
  GameModal,
  GamePanel,
  GameTabs,
  GameTooltip,
  Icon,
  LoadingScreen,
  Notification,
  StatusIndicator,
  type IconName,
} from '@da-hanh/ui';
import { checkServerHealth } from '@/networking/health';
import { translate, type MessageKey } from '@/i18n';
import { captureTranslate } from '@/i18n/capture';
import { anomalyTranslate } from '@/i18n/anomaly';
import { missionTranslate } from '@/i18n/missions';
import { useUiStore, type Screen } from '@/ui/store';
import { equipment, professions } from '@/ui/catalog';
import { StationScene } from '@/ui/StationScene';
import { SettingsScreen } from '@/ui/SettingsScreen';
import { MissionScreen } from '@/ui/MissionScreen';
import { useMenuInput } from '@/ui/useMenuInput';
import type HudScreen from '@/ui/HudScreen';

const EconomyScreen = lazy(() => import('./EconomyScreen'));
const BaseHub = lazy(() => import('./BaseHub'));
const CharacterScreen = lazy(() => import('./CharacterScreen'));
const InventoryPanel = lazy(() => import('./InventoryPanel'));
const MissionOperations = lazy(() => import('./MissionOperations'));
const PrototypeGame = lazy(() => import('./PrototypeGame'));
const GhostLab = lazy(() => import('./GhostLab'));
const CaptureLab = lazy(() => import('./CaptureLab'));
const AnomalyLab = lazy(() => import('./AnomalyLab'));
const ArtifactLab = lazy(() => import('./ArtifactLab'));
const MapDebugViewer = lazy(() => import('./MapDebugViewer'));

type Overlay = 'help' | 'pause' | 'leave' | 'reset' | null;
const navigation: readonly { screen: Screen; label: MessageKey; icon: IconName }[] = [
  { screen: 'main', label: 'main', icon: 'station' },
  { screen: 'characters', label: 'characters', icon: 'person' },
  { screen: 'missions', label: 'missions', icon: 'mission' },
  { screen: 'inventory', label: 'inventory', icon: 'bag' },
];
const screenCopy: Record<Exclude<Screen, 'main' | 'hud'>, [MessageKey, MessageKey]> = {
  characters: ['characterTitle', 'characterDesc'],
  lobby: ['lobbyTitle', 'lobbyDesc'],
  missions: ['missionTitle', 'missionDesc2'],
  settings: ['settingsTitle', 'settingsDesc'],
  inventory: ['inventoryTitle', 'inventoryDesc'],
  results: ['resultsTitle', 'resultsDesc'],
  loading: ['loadingTitle', 'loadingDemoDesc'],
};
export function App({ serverUrl, log }: { serverUrl: string; log: Logger }) {
  const [economy, setEconomy] = useState(() => location.hash === '#economy');
  const [baseHub, setBaseHub] = useState(() => location.hash === '#base');
  const [missionInvite, setMissionInvite] = useState(false);
  const [returnToBase, setReturnToBase] = useState(false);
  const [missionOperations, setMissionOperations] = useState(() =>
    location.hash.startsWith('#missions'),
  );
  const [captureLab, setCaptureLab] = useState(() => location.hash === '#capture');
  const [anomalyLab, setAnomalyLab] = useState(() => location.hash === '#anomaly');
  const [ghostLab, setGhostLab] = useState(() => location.hash === '#ghosts');
  const [artifactLab, setArtifactLab] = useState(() => location.hash === '#artifacts');
  const [prototype, setPrototype] = useState(false);
  const [mapViewer, setMapViewer] = useState(() =>
    new URLSearchParams(location.hash.slice(1)).has('map'),
  );
  const state = useUiStore();
  const { locale, screen, navigate } = state;
  const t = (key: MessageKey) => translate(locale, key);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [notification, setNotification] = useState<MessageKey | null>(null);
  const [inventoryVisited, setInventoryVisited] = useState(false);
  if (screen === 'inventory' && !inventoryVisited) setInventoryVisited(true);
  useEffect(() => {
    if (location.hash === '#inventory') navigate('inventory');
    if (location.hash === '#characters') navigate('characters');
  }, [navigate]);
  const [inventoryTab, setInventoryTab] = useState<'tools' | 'artifacts'>('tools');
  const [outcome, setOutcome] = useState<'success' | 'withdrawn' | 'lost'>('success');
  const [hudModule, setHudModule] = useState<{
    Component: typeof HudScreen;
  } | null>(null);
  const [loadState, setLoadState] = useState<'idle' | 'loading' | 'error'>('idle');
  const main = useRef<HTMLElement>(null);
  const pending = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  const loadingId = useRef(0);
  useEffect(() => {
    const syncLink = () => {
      setBaseHub(location.hash === '#base');
      setMapViewer(new URLSearchParams(location.hash.slice(1)).has('map'));
      setMissionOperations(location.hash.startsWith('#missions'));
      setCaptureLab(location.hash === '#capture');
      setAnomalyLab(location.hash === '#anomaly');
      setGhostLab(location.hash === '#ghosts');
      setArtifactLab(location.hash === '#artifacts');
      if (location.hash === '#characters') navigate('characters');
      if (location.hash === '#inventory') navigate('inventory');
    };
    window.addEventListener('hashchange', syncLink);
    return () => window.removeEventListener('hashchange', syncLink);
  }, [navigate]);
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  useEffect(() => {
    document.documentElement.dataset.motion = state.reducedMotion ? 'reduced' : 'system';
    document.documentElement.dataset.contrast = state.highContrast ? 'high' : 'normal';
    document.documentElement.style.fontSize = `${16 * state.uiScale}px`;
  }, [state.reducedMotion, state.highContrast, state.uiScale]);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (!document.querySelector('dialog[open]')) main.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [screen]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      pending.current?.abort();
    };
  }, []);
  useEffect(() => {
    if (!notification) return;
    const timer = window.setTimeout(() => setNotification(null), 6000);
    return () => window.clearTimeout(timer);
  }, [notification]);
  useMenuInput(
    () => {
      if (overlay) setOverlay(null);
      else if (screen === 'hud') setOverlay('pause');
      else state.back();
    },
    !prototype &&
      !mapViewer &&
      !artifactLab &&
      !ghostLab &&
      !captureLab &&
      !anomalyLab &&
      !missionOperations &&
      !baseHub &&
      !economy,
  );

  const check = async () => {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    state.setConnection('checking');
    const timeout = window.setTimeout(() => controller.abort(), 5000);
    try {
      await checkServerHealth(serverUrl, controller.signal);
      if (mounted.current && pending.current === controller) state.setConnection('online');
    } catch {
      if (mounted.current && pending.current === controller) {
        state.setConnection('offline');
        log('warn', 'client.health_check_failed');
      }
    } finally {
      window.clearTimeout(timeout);
      if (pending.current === controller) pending.current = null;
    }
  };
  const openHud = async () => {
    const request = ++loadingId.current;
    setLoadState('loading');
    navigate('loading');
    try {
      const module = await import('@/ui/HudScreen');
      if (
        mounted.current &&
        request === loadingId.current &&
        useUiStore.getState().screen === 'loading'
      ) {
        setHudModule({ Component: module.default });
        setLoadState('idle');
        navigate('hud');
      }
    } catch {
      if (mounted.current && request === loadingId.current) setLoadState('error');
    }
  };
  const selectedRole = useStore(localCharacters.store, (s) => s.profile.selectedRole);
  const profile = professions.find((p) => p.id === selectedRole) ?? professions[0]!;
  const changeScreen = (next: Screen) => {
    loadingId.current++;
    setLoadState('idle');
    navigate(next);
  };

  if (economy)
    return (
      <Suspense fallback={<main role="status">{t('engineLoading')}</main>}>
        <EconomyScreen
          serverUrl={serverUrl}
          onExit={() => {
            history.replaceState(null, '', location.pathname + location.search);
            setEconomy(false);
          }}
        />
      </Suspense>
    );
  if (baseHub)
    return (
      <Suspense fallback={<main role="status">{t('engineLoading')}</main>}>
        <BaseHub
          onExit={() => {
            history.replaceState(null, '', location.pathname + location.search);
            setBaseHub(false);
          }}
          onMission={(invite) => {
            history.replaceState(null, '', '#missions');
            setMissionInvite(invite);
            setReturnToBase(true);
            setBaseHub(false);
            setMissionOperations(true);
          }}
        />
      </Suspense>
    );
  if (missionOperations)
    return (
      <Suspense fallback={<main role="status">{t('engineLoading')}</main>}>
        <MissionOperations
          serverUrl={serverUrl}
          initialDefinitionId={
            returnToBase
              ? localBase.store.getState().state.selectedMission
              : state.mission === 'orientation'
                ? 'training'
                : 'collection'
          }
          initialMode={missionInvite ? 'host' : 'solo'}
          onExit={() => {
            history.replaceState(null, '', location.pathname + location.search);
            setMissionOperations(false);
            setMissionInvite(false);
            if (returnToBase) {
              history.replaceState(null, '', '#base');
              setBaseHub(true);
              setReturnToBase(false);
            }
          }}
        />
      </Suspense>
    );
  if (anomalyLab)
    return (
      <Suspense fallback={<main role="status">{t('engineLoading')}</main>}>
        <AnomalyLab
          onExit={() => {
            history.replaceState(null, '', location.pathname + location.search);
            setAnomalyLab(false);
          }}
        />
      </Suspense>
    );
  if (captureLab)
    return (
      <Suspense fallback={<main role="status">{t('engineLoading')}</main>}>
        <CaptureLab
          serverUrl={serverUrl}
          onExit={() => {
            history.replaceState(null, '', location.pathname + location.search);
            setCaptureLab(false);
          }}
        />
      </Suspense>
    );
  if (ghostLab)
    return (
      <Suspense fallback={<main role="status">{t('engineLoading')}</main>}>
        <GhostLab
          onExit={() => {
            history.replaceState(null, '', location.pathname + location.search);
            setGhostLab(false);
          }}
        />
      </Suspense>
    );
  if (artifactLab)
    return (
      <Suspense fallback={<main role="status">{t('engineLoading')}</main>}>
        <ArtifactLab onExit={() => setArtifactLab(false)} />
      </Suspense>
    );
  if (mapViewer)
    return (
      <Suspense fallback={<main role="status">{t('engineLoading')}</main>}>
        <MapDebugViewer onExit={() => setMapViewer(false)} />
      </Suspense>
    );
  if (prototype)
    return (
      <Suspense fallback={<main role="status">{t('engineLoading')}</main>}>
        <PrototypeGame onExit={() => setPrototype(false)} />
      </Suspense>
    );
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        {t('skip')}
      </a>
      <aside className="sidebar">
        <button
          className="station-brand"
          aria-label={t('main')}
          onClick={() => changeScreen('main')}
        >
          <span className="station-emblem">
            <Icon name="signal" size={29} />
            <span>13</span>
          </span>
          <span>
            {t('station')}
            <strong>{t('stationNumber')}</strong>
          </span>
        </button>
        <div className="sidebar-divider" />
        <p className="sidebar-label dh-eyebrow">{t('nightshift')}</p>
        <nav aria-label={t('subtitle')}>
          {navigation.map((entry, index) => (
            <button
              className={`nav-item ${screen === entry.screen ? 'active' : ''}`}
              aria-current={screen === entry.screen ? 'page' : undefined}
              key={entry.screen}
              aria-label={t(entry.label)}
              onClick={() => changeScreen(entry.screen)}
            >
              <Icon name={entry.icon} />
              <span>{t(entry.label)}</span>
              <span className="nav-index">0{index + 1}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="station-mark" aria-hidden="true">
            <span>13</span>
            <i />
          </div>
          <p>
            {t('stationNote')}
            <br />
            {t('stationNote2')}
          </p>
          <button
            className={`nav-item ${screen === 'settings' ? 'active' : ''}`}
            aria-label={t('settings')}
            aria-current={screen === 'settings' ? 'page' : undefined}
            onClick={() => changeScreen('settings')}
          >
            <Icon name="settings" />
            <span>{t('settings')}</span>
          </button>
        </div>
      </aside>
      <div className="app-workspace">
        <header className="topbar">
          <div className="topbar-location">
            <span className="live-dot" />
            <span>{t('year')}</span>
            <span className="topbar-rule" />
            <span>{t('nightshift')}</span>
          </div>
          <div className="topbar-tools">
            <span className="prototype-tag">{t('uiPreview')}</span>
            <label className="language-picker">
              <span className="sr-only">{t('language')}</span>
              <select
                value={locale}
                onChange={(event) => state.setLocale(event.target.value === 'en' ? 'en' : 'vi')}
              >
                <option value="vi">VI</option>
                <option value="en">EN</option>
              </select>
            </label>
            <GameButton
              variant="ghost"
              aria-label={t('helpTitle')}
              onClick={() => setOverlay('help')}
            >
              <Icon name="help" />
            </GameButton>
          </div>
        </header>
        <main
          id="main-content"
          ref={main}
          tabIndex={-1}
          className={`main-content screen-${screen}`}
        >
          {screen === 'main' ? (
            <>
              <div className="home-hero">
                <div className="hero-copy">
                  <p className="dh-eyebrow hero-kicker">
                    <span />
                    {t('heroKicker')}
                  </p>
                  <h1>
                    {t('heroTitle')}
                    <span className="title-period">.</span>
                  </h1>
                  <div className="hero-subline">
                    <span />
                    {t('heroLine')}
                  </div>
                  <h2>{t('heroLine2')}</h2>
                  <p className="hero-description">{t('heroDescription')}</p>
                  <div className="hero-actions">
                    <GameButton
                      onClick={() => {
                        history.replaceState(null, '', '#economy');
                        setEconomy(true);
                      }}
                    >
                      {economyTranslate(locale, 'launch')}
                    </GameButton>
                    <GameButton
                      onClick={() => {
                        history.replaceState(null, '', '#base');
                        setBaseHub(true);
                      }}
                    >
                      {baseTranslate(locale, 'enter')}
                    </GameButton>
                    <GameButton onClick={() => setMissionOperations(true)}>
                      {missionTranslate(locale, 'title')}
                    </GameButton>
                    <GameButton onClick={() => setPrototype(true)}>{t('engineLaunch')}</GameButton>
                    <GameButton onClick={() => setGhostLab(true)}>{t('ghostLaunch')}</GameButton>
                    <GameButton onClick={() => setAnomalyLab(true)}>
                      {anomalyTranslate(locale, 'launch')}
                    </GameButton>
                    <GameButton onClick={() => setCaptureLab(true)}>
                      {captureTranslate(locale, 'launch')}
                    </GameButton>
                    <GameButton onClick={() => setMapViewer(true)}>{t('mapLaunch')}</GameButton>
                    <GameButton onClick={() => setArtifactLab(true)}>
                      {t('artifactLaunch')}
                    </GameButton>
                    <GameButton variant="primary" onClick={() => changeScreen('characters')}>
                      <Icon name="signal" />
                      {t('start')}
                      <Icon name="arrow" />
                    </GameButton>
                    <GameButton variant="ghost" onClick={() => changeScreen('missions')}>
                      {t('explore')}
                      <span aria-hidden="true">↗</span>
                    </GameButton>
                  </div>
                  <div className="hero-availability">
                    <StatusIndicator>{t('stationReady')}</StatusIndicator>
                    <span>
                      {t('solo')} / {t('uiPreview')}
                    </span>
                  </div>
                </div>
                <div className="hero-visual">
                  <StationScene />
                  <div className="scene-corner corner-tl" />
                  <div className="scene-corner corner-br" />
                  <div className="scene-top">
                    <span>{t('signalLabel')}</span>
                    <Icon name="signal" size={16} />
                  </div>
                  <div className="scene-coordinate">
                    13° / 2042
                    <br />
                    BS—01
                  </div>
                  <div className="signal-callout">
                    <span className="signal-symbol">
                      <Icon name="signal" size={22} />
                    </span>
                    <span>
                      <strong>{t('signalDetected')}</strong>
                      <small>{t('signalNote')}</small>
                    </span>
                    <span className="signal-bars" aria-hidden="true">
                      ▂▄▆▄▂▅▃
                    </span>
                  </div>
                  <div className="scene-bottom">
                    <span>
                      <i />
                      {t('signalFooter')}
                    </span>
                    <span>CH.013</span>
                  </div>
                </div>
              </div>
              <div className="home-bottom">
                <button className="case-card" onClick={() => changeScreen('missions')}>
                  <span className="case-thumbnail">
                    <StationScene variant="field" />
                  </span>
                  <span>
                    <span className="dh-eyebrow">
                      {t('currentFile')} <span className="case-code">01</span>
                    </span>
                    <strong>{t('missionName')}</strong>
                    <span className="case-meta">
                      {t('missionCode')}
                      <span>◇ {t('danger')}</span>
                    </span>
                  </span>
                  <Icon name="arrow" />
                </button>
                <div className="shift-note">
                  <span className="note-icon">
                    <Icon name="mission" size={24} />
                  </span>
                  <div>
                    <p className="dh-eyebrow">{t('fieldNote')}</p>
                    <p>{t('joke')}</p>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              {screen !== 'hud' && (
                <div className="page-heading">
                  <div>
                    <p className="dh-eyebrow">
                      {t('subtitle')} <span>/ {t(screen)}</span>
                    </p>
                    <h1>{t(screenCopy[screen][0])}</h1>
                    <p>{t(screenCopy[screen][1])}</p>
                  </div>
                  <GameButton variant="ghost" aria-label={t('back')} onClick={() => state.back()}>
                    <Icon name="back" />
                  </GameButton>
                </div>
              )}
              {screen === 'characters' && (
                <>
                  <Suspense fallback={<p role="status">{t('engineLoading')}</p>}>
                    <CharacterScreen
                      embedded
                      onExit={() => state.back()}
                      onMission={() => setMissionOperations(true)}
                    />
                  </Suspense>
                  <div className="page-action-bar">
                    <p>
                      <span className="muted">{t('selectedProfile')}:</span> {t(profile.name)}
                    </p>
                    <GameButton variant="primary" onClick={() => changeScreen('lobby')}>
                      {t('toLobby')}
                      <Icon name="arrow" />
                    </GameButton>
                  </div>
                </>
              )}
              {screen === 'missions' && (
                <MissionScreen onSelect={() => setMissionOperations(true)} />
              )}
              {screen === 'lobby' && (
                <>
                  <div className="lobby-grid">
                    <GamePanel title={t('roster')} eyebrow="01 / SOLO">
                      <div className="roster-person">
                        <span className="roster-avatar">
                          <Icon name="person" size={42} />
                        </span>
                        <div>
                          <strong>{t('you')}</strong>
                          <p>{t(profile.name)}</p>
                          <StatusIndicator>{t('localProfile')}</StatusIndicator>
                        </div>
                      </div>
                      <p className="muted coop-note">{t('coopUnavailable')}</p>
                      <GameButton variant="ghost" onClick={() => changeScreen('characters')}>
                        {t('characters')}
                        <Icon name="arrow" />
                      </GameButton>
                    </GamePanel>
                    <GamePanel title={t('mission')} eyebrow={t('missionCode')}>
                      <div className="lobby-mission-image">
                        <StationScene variant="field" />
                      </div>
                      <h3>{state.mission === 'recovery' ? t('missionName') : t('tutorial')}</h3>
                      <p className="muted future-copy">
                        {state.mission === 'recovery' ? t('missionDesc') : t('tutorialDesc')}
                      </p>
                      <GameButton variant="ghost" onClick={() => changeScreen('missions')}>
                        {t('changeMission')}
                        <Icon name="arrow" />
                      </GameButton>
                    </GamePanel>
                  </div>
                  <GamePanel title={t('kit')}>
                    <div className="equipment-slots">
                      {equipment.map((entry, index) => (
                        <EquipmentSlot
                          key={entry.id}
                          label={t(entry.name)}
                          index={index + 1}
                          active={state.equipment === index}
                          onSelect={() => {
                            state.selectEquipment(index);
                            changeScreen('inventory');
                          }}
                        >
                          <Icon name={entry.icon} size={30} />
                        </EquipmentSlot>
                      ))}
                    </div>
                  </GamePanel>
                  <div className="page-action-bar">
                    <div>
                      <StatusIndicator tone={state.ready ? 'teal' : 'amber'}>
                        {state.ready ? t('readyStatus') : t('notReady')}
                      </StatusIndicator>
                      <p className="muted small-copy">{t('previewExplanation')}</p>
                    </div>
                    <div className="dh-actions">
                      <GameButton
                        aria-pressed={state.ready}
                        onClick={() => state.setReady(!state.ready)}
                      >
                        {state.ready ? t('ready') : t('notReady')}
                      </GameButton>
                      <GameButton
                        variant="primary"
                        disabled={!state.ready}
                        onClick={() => {
                          void openHud();
                        }}
                      >
                        {t('launchPreview')}
                        <Icon name="arrow" />
                      </GameButton>
                    </div>
                  </div>
                </>
              )}
              {screen === 'settings' && (
                <SettingsScreen
                  onReset={() => setOverlay('reset')}
                  onCheck={() => {
                    void check();
                  }}
                />
              )}
              {screen === 'inventory' && (
                <>
                  <GameTabs<'tools' | 'artifacts'>
                    panelId={
                      inventoryTab === 'tools' ? 'inventory-runtime-panel' : 'inventory-panel'
                    }
                    label={t('inventory')}
                    tabs={(['tools', 'artifacts'] as const).map((id) => ({ id, label: t(id) }))}
                    value={inventoryTab}
                    onChange={setInventoryTab}
                  />
                  <div
                    id="inventory-panel"
                    role="tabpanel"
                    hidden={inventoryTab !== 'artifacts'}
                    aria-label={t('artifacts')}
                  >
                    {inventoryTab === 'artifacts' && (
                      <GamePanel>
                        <EmptyState title={t('noArtifacts')} description={t('noArtifactsDesc')}>
                          <GameButton onClick={() => changeScreen('missions')}>
                            {t('explore')}
                          </GameButton>
                        </EmptyState>
                      </GamePanel>
                    )}
                  </div>
                </>
              )}
              {screen === 'loading' && (
                <>
                  {loadState === 'error' ? (
                    <ErrorState
                      title={t('loadingFailed')}
                      description={t('loadingErrorDesc')}
                      retryLabel={t('reload')}
                      onRetry={() => window.location.reload()}
                    />
                  ) : (
                    <LoadingScreen
                      title={t('loadingTitle')}
                      description={
                        loadState === 'loading' ? t('loadingDesc') : t('loadingDemoDesc')
                      }
                      label={loadState === 'loading' ? t('loadingLabel') : t('loadingDemo')}
                    >
                      {loadState !== 'loading' && (
                        <GameButton
                          variant="primary"
                          onClick={() => {
                            void openHud();
                          }}
                        >
                          {t('launchPreview')}
                          <Icon name="arrow" />
                        </GameButton>
                      )}
                    </LoadingScreen>
                  )}
                </>
              )}
              {screen === 'hud' && hudModule && (
                <hudModule.Component onPause={() => setOverlay('pause')} />
              )}
              {screen === 'hud' && !hudModule && (
                <ErrorState
                  title={t('loadingFailed')}
                  description={t('loadingDesc')}
                  retryLabel={t('retry')}
                  onRetry={() => {
                    void openHud();
                  }}
                />
              )}
              {screen === 'results' && (
                <>
                  <GameTabs<'success' | 'withdrawn' | 'lost'>
                    panelId="results-panel"
                    label={t('reportOutcome')}
                    value={outcome}
                    onChange={setOutcome}
                    tabs={(['success', 'withdrawn', 'lost'] as const).map((id) => ({
                      id,
                      label: t(id),
                    }))}
                  />
                  <div
                    id="results-panel"
                    className="results-layout"
                    role="tabpanel"
                    aria-label={t(outcome)}
                  >
                    <GamePanel>
                      <div className={`report-seal seal-${outcome}`}>
                        <Icon
                          name={
                            outcome === 'success'
                              ? 'check'
                              : outcome === 'withdrawn'
                                ? 'back'
                                : 'close'
                          }
                          size={64}
                        />
                      </div>
                      <div className="report-summary">
                        <p className="dh-eyebrow">{t('reportOutcome')}</p>
                        <h2>{t(outcome)}</h2>
                        <p className="muted">{t(`${outcome}Desc`)}</p>
                        <StatusIndicator tone="amber">{t('sampleData')}</StatusIndicator>
                      </div>
                    </GamePanel>
                    <GamePanel>
                      <EmptyState title={t('settlement')} description={t('settlementDesc')} />
                    </GamePanel>
                  </div>
                  <div className="page-action-bar">
                    <p className="dh-eyebrow">{t('prototypeNote')}</p>
                    <GameButton variant="primary" onClick={() => changeScreen('main')}>
                      {t('returnStation')}
                      <Icon name="arrow" />
                    </GameButton>
                  </div>
                </>
              )}
            </>
          )}
          {inventoryVisited && (
            <div
              id="inventory-runtime-panel"
              role="tabpanel"
              aria-label={t('tools')}
              hidden={screen !== 'inventory' || inventoryTab !== 'tools'}
            >
              <Suspense fallback={<p role="status">{t('engineLoading')}</p>}>
                <InventoryPanel serverUrl={serverUrl} />
              </Suspense>
            </div>
          )}
        </main>
        <footer className="app-footer">
          <div className="input-hints">
            <span>
              <kbd>↑ ↓</kbd> {t('keyboardHint')}
            </span>
            <span>
              <kbd>↵ / A</kbd> {t('selectHint')}
            </span>
            <span>
              <kbd>ESC / B</kbd> {t('backHint')}
            </span>
          </div>
          <span className="touch-hint">{t('touchHint')}</span>
          <div className="footer-right">
            <GameTooltip label={t('prototypeNote')}>
              <Icon name="eye" size={15} />
            </GameTooltip>
            <button onClick={() => changeScreen('loading')}>{t('loading')}</button>
            <button onClick={() => changeScreen('results')}>{t('results')}</button>
            <span>{t('build')}</span>
          </div>
        </footer>
      </div>
      <GameModal
        open={overlay === 'help'}
        title={t('helpTitle')}
        closeLabel={t('close')}
        onClose={() => setOverlay(null)}
      >
        <p>{t('helpDesc')}</p>
        <div className="dh-actions">
          <GameButton variant="primary" onClick={() => setOverlay(null)}>
            {t('close')}
          </GameButton>
        </div>
      </GameModal>
      <GameModal
        open={overlay === 'pause'}
        title={t('pauseTitle')}
        closeLabel={t('close')}
        onClose={() => setOverlay(null)}
      >
        <p>{t('pauseDesc')}</p>
        <div className="pause-actions">
          <GameButton variant="primary" onClick={() => setOverlay(null)}>
            {t('resume')}
            <Icon name="arrow" />
          </GameButton>
          <GameButton
            onClick={() => {
              setOverlay(null);
              changeScreen('settings');
            }}
          >
            {t('settings')}
          </GameButton>
          <GameButton
            onClick={() => {
              setOverlay(null);
              changeScreen('inventory');
            }}
          >
            {t('inventory')}
          </GameButton>
          <GameButton
            onClick={() => {
              setOverlay(null);
              changeScreen('results');
            }}
          >
            {t('viewReport')}
          </GameButton>
          <GameButton variant="danger" onClick={() => setOverlay('leave')}>
            {t('leave')}
          </GameButton>
        </div>
      </GameModal>
      <ConfirmDialog
        open={overlay === 'leave' || overlay === 'reset'}
        title={t(overlay === 'reset' ? 'resetTitle' : 'leaveTitle')}
        description={t(overlay === 'reset' ? 'resetDesc' : 'leaveDesc')}
        confirmLabel={t('confirm')}
        cancelLabel={t('cancel')}
        onClose={() => setOverlay(overlay === 'leave' ? 'pause' : null)}
        onConfirm={() => {
          if (overlay === 'reset') state.resetPreferences();
          else changeScreen('main');
          setOverlay(null);
        }}
      />
      {notification && (
        <Notification
          title={t(notification)}
          dismissLabel={t('close')}
          onDismiss={() => setNotification(null)}
        >
          <p>{t('prototypeNote')}</p>
        </Notification>
      )}
    </div>
  );
}
