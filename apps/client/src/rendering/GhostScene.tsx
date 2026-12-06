import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import type { Group, Mesh } from 'three';
import type { GhostEffect, GhostInstance, MapPosition } from '@da-hanh/shared';
/** Runtime refs animate poses; React receives only coarse effect/debug snapshots. */
function Spirit({
  ghost,
  color,
  disguised,
}: {
  ghost: GhostInstance;
  color: string;
  disguised: boolean;
}) {
  const ref = useRef<Group>(null);
  useFrame(() => {
    if (ref.current) {
      ref.current.position.set(ghost.position.x, 0.8, ghost.position.z);
      ref.current.visible = ghost.state !== 'Captured';
    }
  });
  return (
    <group ref={ref}>
      <mesh>
        <boxGeometry args={disguised ? [0.8, 0.6, 0.8] : [0.6, 1.5, 0.45]} />
        <meshStandardMaterial color={color} wireframe={ghost.state === 'Dormant'} />
      </mesh>
      {!disguised && (
        <mesh position={[0, 0.95, 0]}>
          <sphereGeometry args={[0.32, 12, 8]} />
          <meshStandardMaterial color={color} />
        </mesh>
      )}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.72, 0]}>
        <ringGeometry args={[0.65, 0.78, 24]} />
        <meshBasicMaterial
          color={['Alert', 'Interact'].includes(ghost.state) ? '#ffbb66' : color}
        />
      </mesh>
    </group>
  );
}
function Investigator({ actor }: { actor: { position: MapPosition } }) {
  const ref = useRef<Mesh>(null);
  useFrame(() => ref.current?.position.set(actor.position.x, 0.5, actor.position.z));
  return (
    <mesh ref={ref}>
      <cylinderGeometry args={[0.3, 0.3, 1, 12]} />
      <meshStandardMaterial color="#b9eee1" />
    </mesh>
  );
}
export default function GhostScene({
  ghost,
  actor,
  effects,
  path,
  anchor,
  color,
  light,
  failureMessage,
}: {
  ghost: GhostInstance;
  actor: { position: MapPosition };
  effects: readonly GhostEffect[];
  path: readonly MapPosition[];
  anchor: MapPosition | null;
  color: string;
  light: number;
  failureMessage: string;
}) {
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [7, 26, 16], fov: 46 }}
      fallback={<p>{failureMessage}</p>}
    >
      <color attach="background" args={['#081318']} />
      <ambientLight intensity={0.6 + light} />
      <directionalLight position={[5, 12, 2]} intensity={1} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[7.5, -0.05, 0]}>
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
    </Canvas>
  );
}
