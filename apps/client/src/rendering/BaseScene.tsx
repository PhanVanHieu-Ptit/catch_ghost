import { StationDetails } from './visual/StationDetails';
import { Dust } from './visual/SignalEffects';
import { GltfFixture } from './visual/GltfFixture';
import { ArtCanvas, Atmosphere } from './visual/ArtCanvas';
import { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html, PerspectiveCamera } from '@react-three/drei';
import { baseCatalog } from '@da-hanh/content';
import type { BaseState, Locale } from '@da-hanh/shared';
import type { BaseSession } from '../runtime/BaseSession';
import { PlayerAvatar } from './PlayerAvatar';
import { CameraController } from './CameraController';
import { baseTranslate } from '../i18n/base';
interface Props {
  fieldOfView: number;
  session: BaseSession;
  state: BaseState;
  locale: Locale;
  reducedMotion: boolean;
  thirdPerson: boolean;
  paused: boolean;
  onFailure(): void;
}
function World({
  session: s,
  state,
  locale,
  reducedMotion,
  thirdPerson,
  paused,
  onFailure,
  fieldOfView,
}: Props) {
  const frame = useRef({ alpha: 0, paused: false });
  const cameraController = useMemo(() => new CameraController(), []);
  const { gl } = useThree();
  useEffect(() => {
    s.input.attach(gl.domElement);
    const fail = (event: Event) => {
      event.preventDefault();
      onFailure();
    };
    gl.domElement.addEventListener('webglcontextlost', fail);
    return () => gl.domElement.removeEventListener('webglcontextlost', fail);
  }, [gl, s, onFailure]);
  useFrame(({ camera }, dt) => {
    const alpha = s.loop.advance(dt);
    frame.current.alpha = alpha;
    frame.current.paused = s.loop.paused;
    cameraController.update(
      camera,
      s.registry.require('player'),
      s.input.state,
      alpha,
      s.config.eyeOffset -
        (s.motor.crouched
          ? 2 * (s.config.playerHalfHeight - s.config.controller.crouchHalfHeight)
          : 0),
      s.motor,
      s.loop.paused ? 0 : dt,
      thirdPerson,
      false,
      s.physics.clipCamera,
    );
  }, -2);
  const unlocked = (area: string) =>
    baseCatalog.areas.some((a) => a.id === area && a.initial) ||
    baseCatalog.upgrades.some(
      (u) => u.effect === 'area' && u.area === area && state.upgrades.includes(u.id),
    );
  return (
    <>
      <PlayerAvatar
        player={s.registry.require('player')}
        motor={s.motor}
        input={s.input.state}
        visible={thirdPerson}
        frame={frame}
        reducedMotion={reducedMotion}
      />
      <PerspectiveCamera makeDefault fov={fieldOfView} near={0.05} far={65} />
      <Atmosphere far={55} />
      <StationDetails length={22} width={15} z={-7} paused={paused} />
      <Dust paused={paused} />
      <GltfFixture position={[2, 1.1, -1]} />
      {[...s.registry.entities.values()]
        .filter(
          (e) =>
            e.definition.kind !== 'player' &&
            (!e.definition.id.startsWith('gate.') || !unlocked(e.definition.id.slice(5))),
        )
        .map((e) => (
          <mesh
            castShadow
            receiveShadow
            key={e.definition.id}
            position={e.definition.position}
            scale={e.definition.size}
          >
            <boxGeometry />
            <meshStandardMaterial color={e.definition.color} flatShading roughness={0.95} />
          </mesh>
        ))}
      {baseCatalog.areas.map((a, i) => (
        <group key={a.id} position={a.position}>
          <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[a.id === 'archives' ? 3.8 : 5.8, 5.8]} />
            <meshStandardMaterial color={a.color} transparent opacity={0.16} />
          </mesh>
          <Html
            position={[0, 2.2, -1.4]}
            center
            distanceFactor={9}
            style={{ pointerEvents: 'none', whiteSpace: 'nowrap' }}
          >
            <span className="base-world-label">
              0{i + 1} · {baseCatalog.strings[locale][a.name]}
              {!unlocked(a.id) ? ' ◇' : ''}
            </span>
          </Html>
          <mesh userData={{ bloom: true }} position={[0, 1.85, -1.4]}>
            <boxGeometry args={[1.7, 0.04, 0.65]} />
            <meshStandardMaterial color={a.color} emissive={a.color} emissiveIntensity={0.6} />
          </mesh>
        </group>
      ))}
      {state.decorations.map((d) => {
        const socket = baseCatalog.sockets.find((s) => s.id === d.socketId)!,
          def = baseCatalog.decorations.find((v) => v.id === d.decorationId)!;
        return (
          <group
            key={d.decorationId}
            position={socket.position}
            rotation={[0, (d.rotation * Math.PI) / 2, 0]}
          >
            <mesh>
              <boxGeometry
                args={d.decorationId === 'banner' ? [0.8, 0.5, 0.12] : [0.3, 0.6, 0.3]}
              />
              <meshStandardMaterial color={def.color} />
            </mesh>
            {d.decorationId === 'plant' && (
              <mesh position={[0, 0.4, 0]}>
                <coneGeometry args={[0.35, 0.6, 5]} />
                <meshStandardMaterial color={def.color} />
              </mesh>
            )}
          </group>
        );
      })}
      {state.displays.map((d) => (
        <mesh key={d.slot} position={[-6.5 + d.slot, 1.45, -6.4]}>
          <icosahedronGeometry args={[0.25, 0]} />
          <meshStandardMaterial color="#efca81" emissive="#75542a" />
        </mesh>
      ))}
      {state.habitats
        .filter((h) => h.active)
        .map((h, i) => (
          <group key={h.speciesId} position={[-6.7 + i, 1.4, -12.4]}>
            <mesh>
              <sphereGeometry args={[0.28, 12, 8]} />
              <meshStandardMaterial color="#a7ddc6" transparent opacity={0.65} />
            </mesh>
            <mesh position={[0, -0.7, 0]}>
              <cylinderGeometry args={[0.5, 0.5, 0.1, 16]} />
              <meshStandardMaterial color="#528376" />
            </mesh>
          </group>
        ))}
      {unlocked('rest') && (
        <mesh position={[-5, 0.3, -16]}>
          <boxGeometry args={[2.8, 0.6, 0.8]} />
          <meshStandardMaterial color="#8c718d" />
        </mesh>
      )}
      {s.trainingPoints.map((p, i) => (
        <mesh key={i} position={[p[0], 0.03, p[1]]} rotation={[-Math.PI / 2, 0, 0]}>
          <Html center>
            <span className="base-world-label">{i + 1}</span>
          </Html>
          <ringGeometry args={[0.35, 0.55, 24]} />
          <meshBasicMaterial color={['#93e6c7', '#f0c777', '#8bc7ed', '#dcb3ed'][i]!} />
        </mesh>
      ))}
    </>
  );
}
export const BaseScene = memo(function BaseScene(props: Props) {
  return (
    <ArtCanvas
      aria-label="3D"
      fallback={<p role="alert">{baseTranslate(props.locale, 'failed')}</p>}
    >
      <World {...props} />
    </ArtCanvas>
  );
});
