import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import type { Group } from 'three';
import type { PlayerState } from '@da-hanh/game-core';
import { ArtCanvas, Atmosphere } from './visual/ArtCanvas';
import { CharacterRig } from './visual/CharacterRig';
import { SpiritModel } from './visual/SpiritModel';
import { StaticInstances, type InstanceTransform } from './visual/StaticInstances';
import { FixtureDetails } from './visual/FixtureDetails';
import { StationDetails } from './visual/StationDetails';
import { SignalEffect, Dust } from './visual/SignalEffects';
import { GltfFixture } from './visual/GltfFixture';
import { useVisuals } from './visual/VisualContext';
import { AnimationManager } from './AnimationManager';
import { playerClips } from './PlayerAnimations';
import { approach, palette } from '../config/visual';

/** Uses the same ambient/key/torch values as Lite, so surface review remains representative. */
function SpiritPortrait({ paused, state }: { paused: boolean; state: string }) {
  const { reducedMotion } = useVisuals();
  return (
    <>
      <color attach="background" args={['#101b24']} />
      <fog attach="fog" args={['#101b24', 9, 34]} />
      <hemisphereLight args={['#b8d5d0', '#27313a', 0.75]} />
      <directionalLight position={[3, 10, 5]} intensity={1.05} color="#e9d0a7" />
      <spotLight
        position={[0.8, 1.8, 3.2]}
        intensity={20}
        angle={0.55}
        penumbra={0.7}
        distance={16}
        color="#fff1cf"
      />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.025, 0]}>
        <planeGeometry args={[16, 16]} />
        <meshStandardMaterial color="#273430" roughness={1} />
      </mesh>
      <mesh position={[0, 1.5, -2.5]}>
        <boxGeometry args={[7, 3, 0.2]} />
        <meshStandardMaterial color="#223c39" roughness={1} />
      </mesh>
      {[-2, -1, 1, 2].map((x) => (
        <mesh key={x} position={[x * 0.8, 1.35, -2.3]}>
          <boxGeometry args={[0.015, 2.7, 0.03]} />
          <meshStandardMaterial color="#576354" roughness={1} />
        </mesh>
      ))}
      <group position={[0, 1.025, 0]}>
        <SpiritModel identity="ma-chuong" state={state} color="#dab06a" paused={paused} />
      </group>
      <OrbitControls
        makeDefault
        target={[0, 1.08, 0]}
        enableDamping={!reducedMotion}
        enablePan={false}
        minDistance={1.35}
        maxDistance={6}
        maxPolarAngle={Math.PI / 1.8}
      />
    </>
  );
}

function Character({ animation, paused }: { animation: PlayerState; paused: boolean }) {
  const root = useRef<Group>(null),
    upper = useMemo(() => new AnimationManager(), []),
    lower = useMemo(() => new AnimationManager(), []);
  const { reducedMotion } = useVisuals();
  useEffect(() => {
    if (root.current) {
      upper.addPlayer(root.current, playerClips('upper'));
      lower.addPlayer(root.current, playerClips('lower'));
    }
    return () => {
      upper.dispose();
      lower.dispose();
    };
  }, [upper, lower]);
  useFrame((_, dt) => {
    if (!root.current || paused) return;
    upper.transition(root.current, animation, reducedMotion ? 0 : 0.18);
    lower.transition(
      root.current,
      animation === 'Carrying' ? 'Walking' : animation,
      reducedMotion ? 0 : 0.18,
    );
    upper.update(reducedMotion ? 0 : Math.min(dt, 0.1));
    lower.update(reducedMotion ? 0 : Math.min(dt, 0.1));
  });
  return (
    <group ref={root} position={[-1, 0.85, 0.1]} rotation={[0, -0.35, 0]}>
      <CharacterRig expression={animation} />
      {animation === 'Carrying' && (
        <mesh position={[0, 0.1, -0.65]} scale={[0.65, 0.45, 0.45]} castShadow>
          <boxGeometry />
          <meshStandardMaterial color={palette.brass} />
          <FixtureDetails kind="pickup" />
        </mesh>
      )}
    </group>
  );
}
const doorSlats: readonly InstanceTransform[] = [-0.6, -0.3, 0, 0.3, 0.6].map((y) => ({
  position: [0, y, -0.1],
}));
function Door({ open, paused }: { open: boolean; paused: boolean }) {
  const leaf = useRef<Group>(null),
    { reducedMotion } = useVisuals();
  useFrame((_, dt) => {
    if (leaf.current && !paused)
      leaf.current.position.y = reducedMotion
        ? open
          ? 2.7
          : 1.25
        : approach(leaf.current.position.y, open ? 2.7 : 1.25, dt, 5);
  });
  return (
    <group position={[0, 0, 2.8]}>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 1.06, 1.5, 0]} castShadow>
          <boxGeometry args={[0.18, 3, 0.3]} />
          <meshStandardMaterial color={palette.ink} />
        </mesh>
      ))}
      <group ref={leaf} position={[0, 1.25, 0]}>
        <mesh castShadow>
          <boxGeometry args={[1.9, 2.5, 0.16]} />
          <meshStandardMaterial color={palette.wall} roughness={0.95} />
        </mesh>
        <StaticInstances transforms={doorSlats}>
          <boxGeometry args={[1.7, 0.035, 0.035]} />
          <meshStandardMaterial color={palette.ink} />
        </StaticInstances>
        <mesh position={[0, 0.8, -0.1]} userData={{ bloom: true }}>
          <boxGeometry args={[0.6, 0.05, 0.03]} />
          <meshStandardMaterial
            color={palette.brass}
            emissive={palette.brass}
            emissiveIntensity={1.6}
          />
        </mesh>
      </group>
    </group>
  );
}
export function VisualStage({
  animation,
  paused,
  doorOpen,
  effect,
  failureMessage,
  portrait = false,
  spiritState = 'Patrol',
}: {
  animation: PlayerState;
  paused: boolean;
  doorOpen: boolean;
  effect: 'none' | 'capture' | 'anomaly';
  failureMessage: string;
  portrait?: boolean;
  spiritState?: string;
}) {
  const { budget, reducedMotion } = useVisuals();
  if (portrait)
    return (
      <ArtCanvas
        key="spirit"
        aria-label="3D"
        camera={{ position: [1.55, 1.75, 3.2], fov: 39 }}
        fallback={<p role="alert">{failureMessage}</p>}
      >
        <SpiritPortrait paused={paused} state={spiritState} />
      </ArtCanvas>
    );
  return (
    <ArtCanvas
      key="room"
      aria-label="3D"
      camera={{ position: [-6, 4.1, -7.6], fov: 43 }}
      fallback={<p role="alert">{failureMessage}</p>}
    >
      <Atmosphere far={32} />
      <mesh position={[0, -0.15, 0]} receiveShadow>
        <boxGeometry args={[8, 0.3, 7]} />
        <meshStandardMaterial color="#344d4f" roughness={1} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[side * 3.8, 1.3, 0.3]} castShadow receiveShadow>
            <boxGeometry args={[0.22, 2.6, 6]} />
            <meshStandardMaterial color={palette.wall} roughness={1} flatShading />
          </mesh>
          <mesh position={[side * 3.65, 0.4, 0.3]}>
            <boxGeometry args={[0.1, 0.8, 6]} />
            <meshStandardMaterial color={palette.ink} />
          </mesh>
          <mesh position={[side * 2.5, 2.8, 0.3]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.11, 0.11, 5.8, 6]} />
            <meshStandardMaterial color="#886b4a" flatShading />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.03, 2.3]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[6.8, 0.035]} />
        <meshStandardMaterial color={palette.brass} />
      </mesh>
      <StationDetails length={6} width={7.6} z={0} paused={paused} />
      <Door open={doorOpen} paused={paused} />
      <Character animation={animation} paused={paused} />
      {[0, 1, 2].map((i) => (
        <group
          key={i}
          position={[0.9 + i * 0.85, 1.05, 0.6 + i * 0.15]}
          rotation={[0, Math.PI, 0]}
          scale={0.75}
        >
          <SpiritModel
            identity={['fold', 'seam', 'rain'][i]!}
            state={effect === 'capture' ? 'Weakened' : effect === 'anomaly' ? 'Alert' : 'Roam'}
            color={['#bba5ec', '#85c9b6', '#dab06a'][i]!}
            paused={paused}
          />
        </group>
      ))}
      <group position={[-2.7, 0.65, 1.2]}>
        <mesh castShadow>
          <boxGeometry args={[1.1, 1.3, 0.6]} />
          <meshStandardMaterial color={palette.ink} />
        </mesh>
        <group position={[0, 0.25, -0.32]} scale={[0.8, 0.7, 0.4]}>
          <FixtureDetails kind="device" />
        </group>
      </group>
      <mesh position={[-2.2, 0.42, -1.3]} castShadow scale={[0.7, 0.7, 0.7]}>
        <boxGeometry />
        <meshStandardMaterial color={palette.brass} roughness={0.9} />
        <FixtureDetails kind="pickup" />
      </mesh>
      <GltfFixture position={[2.8, 0.4, -1.9]} />
      {effect !== 'none' && (
        <SignalEffect kind={effect} position={[1.6, 0.05, 0.8]} paused={paused} progress={0.5} />
      )}
      <Dust paused={paused} />
      {budget.contactShadows && (
        <ContactShadows
          position={[0, 0.015, 0]}
          scale={10}
          opacity={0.22}
          blur={2}
          far={4}
          resolution={256}
          frames={paused || reducedMotion ? 1 : Infinity}
        />
      )}
      <OrbitControls
        makeDefault
        target={[0, 1, 0]}
        enableDamping={!reducedMotion}
        enablePan={false}
        minDistance={4}
        maxDistance={14}
        maxPolarAngle={Math.PI / 2.05}
      />
    </ArtCanvas>
  );
}
