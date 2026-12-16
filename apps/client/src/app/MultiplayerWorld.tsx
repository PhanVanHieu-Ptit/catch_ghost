import { useSceneAudio } from '../audio/useSceneAudio';
import { useEffect, useRef } from 'react';
import { useStore } from 'zustand';
import { missionCatalog } from '@da-hanh/content';
import type { Locale, MatchState, MovementInput } from '@da-hanh/shared';
import { neutralInput } from '@da-hanh/game-core';
import type { LobbyConnection } from '@/networking/LobbyConnection';
import { MultiplayerScene } from '@/rendering/MultiplayerScene';
import { networkTranslate } from '@/i18n/network';
import { TeamPanel } from './TeamPanel';
import { useUiStore } from '@/ui/store';

export function MultiplayerWorld({
  connection,
  state,
  locale,
}: {
  connection: LobbyConnection;
  state: MatchState;
  locale: Locale;
}) {
  const safety = useStore(connection.store, (s) => s.safety);
  const receive = safety.settings.communication === 'preset';
  const muted = safety.muted;
  const setReceive = (value: boolean) =>
    connection.safety({
      type: 'settings',
      settings: { ...safety.settings, communication: value ? 'preset' : 'off' },
    });
  const setMuted = (value: readonly string[]) => {
    for (const id of new Set([...value, ...muted])) {
      if (value.includes(id) !== muted.includes(id))
        connection.safety({ type: 'mute', targetId: id, enabled: value.includes(id) });
    }
  };
  const surface = useRef<HTMLDivElement>(null);
  const controls =
    useRef<{ -readonly [K in keyof MovementInput]: MovementInput[K] }>(neutralInput());
  const reducedMotion = useUiStore((s) => s.reducedMotion);
  const bindings = useUiStore((s) => s.bindings);
  const sensitivity = useUiStore((s) => s.sensitivity);
  const t = (key: Parameters<typeof networkTranslate>[1]) => networkTranslate(locale, key);
  const metrics = useStore(connection.network.metrics);
  const playerId = connection.network.playerId,
    world = state.world,
    me = world?.players[playerId];
  const sound = useSceneAudio();
  useEffect(() => {
    if (world) sound?.networkSnapshot(world, playerId);
    if (state.mission) sound?.missionSnapshot(state.mission, playerId);
  }, [sound, world, playerId, state.mission]);
  const actor = state.mission?.actors.find((a) => a.id === playerId);
  const canMove =
    actor?.status === 'Active' &&
    actor.connected &&
    !state.mission?.manifest &&
    !state.mission?.cargo.some((c) => c.partnerId === playerId && c.custody === 'carried');
  const spectatorId = state.cooperation?.members[playerId]?.spectating ?? null;
  useEffect(() => {
    const element = surface.current;
    if (!element) return;
    connection.network.enable(!!canMove);
    const reset = () => {
      controls.current = {
        ...neutralInput(),
        yaw: controls.current.yaw,
        pitch: controls.current.pitch,
      };
      connection.network.setControls(controls.current);
    };
    const keys = new Set<string>();
    const held = (action: 'forward' | 'back' | 'left' | 'right' | 'sprint' | 'crouch') =>
      bindings[action].some((code) => keys.has(code));
    const update = () => {
      const input = controls.current;
      input.moveX = Number(held('right')) - Number(held('left'));
      input.moveZ = Number(held('back')) - Number(held('forward'));
      input.sprint = held('sprint');
      input.crouch = held('crouch');
      if (
        keys.has('KeyQ') &&
        !['forward', 'back', 'left', 'right', 'sprint', 'crouch'].some((a) =>
          bindings[a as 'forward'].includes('KeyQ'),
        )
      )
        input.yaw += 0.15;
      if (
        keys.has('KeyE') &&
        !['forward', 'back', 'left', 'right', 'sprint', 'crouch'].some((a) =>
          bindings[a as 'forward'].includes('KeyE'),
        )
      )
        input.yaw -= 0.15;
      input.yaw = Math.atan2(Math.sin(input.yaw), Math.cos(input.yaw));
      connection.network.setControls(input);
    };
    const down = (event: KeyboardEvent) => {
      if (
        (event.code === 'KeyP' || event.code === 'KeyH') &&
        !event.repeat &&
        !['forward', 'back', 'left', 'right', 'sprint', 'crouch'].some((a) =>
          bindings[a as 'forward'].includes(event.code),
        )
      ) {
        event.preventDefault();
        if (connection.store.getState().safety.settings.communication !== 'preset') return;
        connection.team({ type: 'ping', kind: event.code === 'KeyP' ? 'here' : 'help' });
        return;
      }
      if (!canMove) return;
      if (
        ![
          ...bindings.forward,
          ...bindings.back,
          ...bindings.left,
          ...bindings.right,
          ...bindings.sprint,
          ...bindings.crouch,
          'KeyQ',
          'KeyE',
        ].includes(event.code)
      )
        return;
      event.preventDefault();
      keys.add(event.code);
      update();
    };
    const up = (event: KeyboardEvent) => {
      keys.delete(event.code);
      update();
    };
    const blur = () => {
      keys.clear();
      reset();
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || event.buttons !== 1) return;
      controls.current.yaw = Math.atan2(
        Math.sin(controls.current.yaw - event.movementX * 0.006 * sensitivity),
        Math.cos(controls.current.yaw - event.movementX * 0.006 * sensitivity),
      );
      controls.current.pitch = Math.max(
        -Math.PI / 2,
        Math.min(Math.PI / 2, controls.current.pitch - event.movementY * 0.006 * sensitivity),
      );
      connection.network.setControls(controls.current);
    };
    element.addEventListener('keydown', down);
    element.addEventListener('keyup', up);
    element.addEventListener('blur', blur);
    element.addEventListener('pointermove', move);
    window.addEventListener('blur', blur);
    document.addEventListener('visibilitychange', blur);
    return () => {
      connection.network.enable(false);
      reset();
      element.removeEventListener('keydown', down);
      element.removeEventListener('keyup', up);
      element.removeEventListener('blur', blur);
      element.removeEventListener('pointermove', move);
      window.removeEventListener('blur', blur);
      document.removeEventListener('visibilitychange', blur);
    };
  }, [connection, canMove, bindings, sensitivity]);
  if (!world || !me) return null;
  const door = world.doors[me.nodeId];
  return (
    <section className="multiplayer-card">
      <h2>{t('title')}</h2>
      <p id="network-controls">{t('instructions')}</p>
      <div
        className="multiplayer-world"
        ref={surface}
        tabIndex={0}
        aria-label={t('view')}
        aria-describedby="network-controls"
        onPointerDown={(event) => event.currentTarget.focus()}
      >
        <MultiplayerScene
          cooperation={state.cooperation ?? null}
          spectatorId={spectatorId}
          receiveSignals={receive}
          muted={muted}
          world={world}
          nodes={missionCatalog.nodes}
          playerId={playerId}
          port={connection.network}
          reducedMotion={reducedMotion}
          label={t('view')}
        />
      </div>
      <div className="multiplayer-actions">
        {(
          [
            ['forward', 0, -1],
            ['back', 0, 1],
            ['left', -1, 0],
            ['right', 1, 0],
            ['turnLeft', 0, 0],
            ['turnRight', 0, 0],
          ] as const
        ).map(([key, x, z]) => (
          <button
            key={key}
            disabled={!canMove}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              controls.current = {
                ...controls.current,
                moveX: x,
                moveZ: z,
                yaw: Math.atan2(
                  Math.sin(
                    controls.current.yaw +
                      (key === 'turnLeft' ? 0.3 : key === 'turnRight' ? -0.3 : 0),
                  ),
                  Math.cos(
                    controls.current.yaw +
                      (key === 'turnLeft' ? 0.3 : key === 'turnRight' ? -0.3 : 0),
                  ),
                ),
              };
              connection.network.setControls(controls.current);
            }}
            onPointerUp={() => {
              controls.current = { ...controls.current, moveX: 0, moveZ: 0 };
              connection.network.setControls(controls.current);
            }}
            onPointerCancel={() => {
              controls.current = {
                ...neutralInput(),
                yaw: controls.current.yaw,
                pitch: controls.current.pitch,
              };
              connection.network.setControls(controls.current);
            }}
          >
            {t(key)}
          </button>
        ))}
        {door && (
          <button disabled={!canMove} onClick={() => connection.door(door.id, !door.open)}>
            {t(door.open ? 'close' : 'open')}
          </button>
        )}
      </div>
      <TeamPanel
        connection={connection}
        state={state}
        locale={locale}
        receive={receive}
        setReceive={setReceive}
        muted={muted}
        setMuted={setMuted}
      />
      <p>
        {t('anomaly')}:{' '}
        <strong data-testid="network-anomaly">{world.anomaly.value.toFixed(1)}</strong> ·{' '}
        {t('pose')}:{' '}
        <output data-testid="network-pose">
          {me.position.x.toFixed(2)}, {me.position.z.toFixed(2)}
        </output>
      </p>
      <details className="network-debug" open>
        <summary>{t('debug')}</summary>
        <dl data-testid="network-debug">
          <dt>{t('rtt')}</dt>
          <dd data-testid="network-rtt">
            {metrics.rtt === null ? '—' : `${Math.round(metrics.rtt)} ms`}
          </dd>
          <dt>{t('jitter')}</dt>
          <dd>{Math.round(metrics.jitter)} ms</dd>
          <dt>{t('rate')}</dt>
          <dd>
            {metrics.incomingRate.toFixed(1)} / {metrics.outgoingRate.toFixed(1)}
          </dd>
          <dt>{t('bandwidth')}</dt>
          <dd>
            {(metrics.incomingBytes / 1024).toFixed(2)} /{' '}
            {(metrics.outgoingBytes / 1024).toFixed(2)}
          </dd>
          <dt>{t('corrections')}</dt>
          <dd>{metrics.reconciliations}</dd>
          <dt>{t('pending')}</dt>
          <dd>{metrics.pendingInputs}</dd>
          <dt>{t('resyncs')}</dt>
          <dd>{metrics.resyncs}</dd>
        </dl>
        <ul data-testid="network-party-poses">
          {Object.values(world.players).map((p) => (
            <li key={p.id}>
              {state.players.find((a) => a.id === p.id)?.name}: {p.position.x.toFixed(2)},{' '}
              {p.position.z.toFixed(2)} · {p.animation}
            </li>
          ))}
        </ul>
        <p role="status">{t(metrics.stale ? 'stale' : 'healthy')}</p>
      </details>
    </section>
  );
}
