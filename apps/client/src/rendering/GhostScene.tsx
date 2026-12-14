import { approach, approachAngle } from '../config/visual';
import { SpiritModel } from './visual/SpiritModel';
import { CharacterRig } from './visual/CharacterRig';
import { SignalEffect, ContactDecal } from './visual/SignalEffects';
import { ArtCanvas, Atmosphere } from './visual/ArtCanvas';
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import type { Group } from 'three';
import type { GhostEffect, GhostInstance, MapPosition } from '@da-hanh/shared';
/** Runtime refs animate poses; React receives only coarse effect/debug snapshots. */
function Spirit({
  ghost,
  color,
  disguised,
  paused,
}: {
  ghost: GhostInstance;
  color: string;
  disguised: boolean;
  paused: boolean;
}) {
  const ref = useRef<Group>(null),
    initialized = useRef(false);
  useFrame((_, dt) => {
    if (ref.current) {
      if (!initialized.current) {
        ref.current.position.set(ghost.position.x, 0.8, ghost.position.z);
        ref.current.rotation.y = ghost.heading;
        initialized.current = true;
      }
      if (!paused) {
        ref.current.position.x = approach(ref.current.position.x, ghost.position.x, dt, 20);
        ref.current.position.z = approach(ref.current.position.z, ghost.position.z, dt, 20);
        ref.current.rotation.y = approachAngle(ref.current.rotation.y, ghost.heading, dt);
      }
      ref.current.visible = ghost.state !== 'Captured';
    }
  });
  return (
    <group ref={ref}>
      <SpiritModel
        identity={ghost.definitionId}
        state={ghost.state}
        color={color}
        disguised={disguised}
        paused={paused}
      />
      {['Capturable', 'Weakened'].includes(ghost.state) && (
        <SignalEffect kind="capture" position={[0, -0.7, 0]} paused={paused} />
      )}
    </group>
  );
}
function Investigator({ actor }: { actor: { position: MapPosition } }) {
  const ref = useRef<Group>(null);
  useFrame(() => ref.current?.position.set(actor.position.x, 0.85, actor.position.z));
  return (
    <group ref={ref}>
      <CharacterRig />
      <group position={[0, -0.84, 0]}>
        <ContactDecal />
      </group>
    </group>
  );
}
export default function GhostScene({
  ghost,
  paused,
  actor,
  effects,
  path,
  anchor,
  color,
  light,
  failureMessage,
}: {
  ghost: GhostInstance;
  paused: boolean;
  actor: { position: MapPosition };
  effects: readonly GhostEffect[];
  path: readonly MapPosition[];
  anchor: MapPosition | null;
  color: string;
  light: number;
  failureMessage: string;
}) {
  return (
    <ArtCanvas camera={{ position: [7, 26, 16], fov: 46 }} fallback={<p>{failureMessage}</p>}>
      <Atmosphere far={65} lights={false} />
      <ambientLight intensity={0.25 + light * 0.35} />
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[7.5, -0.05, 0]}>
        <planeGeometry args={[21, 14]} />
        <meshStandardMaterial color="#233e41" />
      </mesh>
      <gridHelper args={[28, 28, '#486660', '#314e4d']} position={[7.5, 0, 0]} />
      {[
        { x: 6, z: -3, w: 0.5, d: 8 },
        { x: 6, z: 6, w: 0.5, d: 2 },
      ].map((w, i) => (
        <mesh key={i} position={[w.x, 1, w.z]}>
          <boxGeometry args={[w.w, 2, w.d]} />
          <meshStandardMaterial color="#708d86" />
        </mesh>
      ))}
      <Spirit
        ghost={ghost}
        paused={paused}
        color={color}
        disguised={effects.some((e) => e.ability === 'disguise')}
      />
      <Investigator actor={actor} />
      {path.length > 0 && (
        <Line
          points={[
            [ghost.position.x, 0.15, ghost.position.z],
            ...path.map((p) => [p.x, 0.15, p.z] as [number, number, number]),
          ]}
          color="#dfb87b"
          lineWidth={2}
        />
      )}
      {anchor && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[anchor.x, 0.1, anchor.z]}>
          <ringGeometry args={[0.9, 1, 32]} />
          <meshBasicMaterial color="#9de3ca" />
        </mesh>
      )}
      {effects
        .filter((e) => e.decoy && e.ability !== 'disguise')
        .map((e) => (
          <mesh key={e.id} position={[e.position.x, 0.9, e.position.z]}>
            {e.ability === 'lureLight' ? (
              <sphereGeometry args={[0.4, 12, 8]} />
            ) : (
              <boxGeometry args={[0.6, 1.6, 0.5]} />
            )}
            <meshStandardMaterial
              color={color}
              emissive={color}
              emissiveIntensity={e.ability === 'lureLight' ? 0.8 : 0}
              wireframe={e.ability === 'reflection'}
            />
          </mesh>
        ))}
      {effects
        .filter(
          (e) => e.ability === 'darkness' || e.ability === 'timeShift' || e.ability === 'bell',
        )
        .map((e) => (
          <mesh
            key={e.id}
            rotation={[-Math.PI / 2, 0, 0]}
            position={[e.position.x, 0.07, e.position.z]}
          >
            <ringGeometry args={[1.8, 2, 32]} />
            <meshBasicMaterial color={color} />
          </mesh>
        ))}
    </ArtCanvas>
  );
}
