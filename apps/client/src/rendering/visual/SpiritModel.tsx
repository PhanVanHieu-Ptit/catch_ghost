import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { approach, palette } from '../../config/visual';
import { useVisuals } from './VisualContext';
/** Folded route card / staggered clock seam / rain collector: original infrastructure motifs. */
export function SpiritModel({
  identity,
  state,
  color = palette.resonance,
  disguised = false,
  paused = false,
}: {
  identity: string;
  state: string;
  color?: string;
  disguised?: boolean;
  paused?: boolean;
}) {
  const body = useRef<Group>(null),
    phase = useRef(0);
  const { reducedMotion } = useVisuals();
  const variant = [...identity].reduce((a, c) => a + c.charCodeAt(0), 0) % 3;
  const threat = ['Alert', 'Chase', 'Hunt', 'Interact', 'Attacking'].includes(state);
  const captured = state === 'Captured';
  useFrame((_, dt) => {
    if (!body.current) return;
    if (!paused) phase.current += Math.min(dt, 0.1);
    const t = phase.current;
    body.current.position.y = reducedMotion ? 0 : Math.sin(t * 1.7) * 0.08;
    body.current.rotation.z = reducedMotion ? 0 : Math.sin(t * 1.2) * 0.045;
    body.current.scale.y = approach(
      body.current.scale.y,
      threat ? 1.12 : state === 'Weakened' ? 0.75 : 1,
      paused ? 0 : dt,
    );
  });
  return (
    <group visible={!captured}>
      <group ref={body}>
        {disguised ? (
          <mesh castShadow>
            <boxGeometry args={[0.8, 0.65, 0.8]} />
            <meshStandardMaterial color={palette.brass} flatShading />
          </mesh>
        ) : (
          <>
            <mesh castShadow rotation={[0, 0, variant === 1 ? -0.12 : 0]}>
              {variant === 0 ? (
                <coneGeometry args={[0.5, 1.3, 5]} />
              ) : variant === 1 ? (
                <boxGeometry args={[0.65, 1.2, 0.23]} />
              ) : (
                <cylinderGeometry args={[0.5, 0.28, 1.1, 6]} />
              )}
              <meshStandardMaterial color={color} roughness={0.95} flatShading />
            </mesh>
            {[-1, 1].map((side) => (
              <group key={side}>
                <mesh
                  position={[side * 0.4, threat ? 0.3 : -0.05, 0]}
                  rotation={[0, 0, side * (threat ? 1 : 0.25)]}
                  castShadow
                >
                  <boxGeometry args={[0.12, 0.65, 0.19]} />
                  <meshStandardMaterial color={color} flatShading />
                </mesh>
                <mesh
                  position={[side * 0.13, 0.3, -0.28]}
                  rotation={[0, 0, side * (threat ? 0.25 : -0.12)]}
                  userData={{ bloom: true }}
                >
                  <boxGeometry args={[0.1, threat ? 0.04 : 0.075, 0.035]} />
                  <meshStandardMaterial
                    color={palette.ink}
                    emissive={palette.paper}
                    emissiveIntensity={1.1}
                  />
                </mesh>
              </group>
            ))}
            {[0, 1, 2].map((i) => (
              <mesh
                key={i}
                position={[variant === 1 ? -0.1 + i * 0.1 : 0, 0.1 - i * 0.22, -0.27]}
                userData={{ bloom: true }}
              >
                <boxGeometry
                  args={variant === 1 ? [0.025, 0.12, 0.025] : [0.3 - i * 0.04, 0.025, 0.025]}
                />
                <meshStandardMaterial
                  color={palette.paper}
                  emissive={color}
                  emissiveIntensity={1.5}
                />
              </mesh>
            ))}
            <mesh position={[0.03, 0.75, 0.02]} rotation={[0, 0, -0.15]} castShadow>
              <boxGeometry args={[0.7, 0.12, 0.4]} />
              <meshStandardMaterial color={palette.ink} />
            </mesh>
          </>
        )}
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.73, 0]}>
        <ringGeometry args={[threat ? 0.7 : 0.58, threat ? 0.82 : 0.64, threat ? 3 : 6]} />
        <meshBasicMaterial color={threat ? palette.danger : color} />
      </mesh>
    </group>
  );
}
