import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Detailed } from '@react-three/drei';
import { Object3D, type Group, type InstancedMesh } from 'three';
import { StaticInstances, type InstanceTransform } from './StaticInstances';
import { palette } from '../../config/visual';
import { useVisuals } from './VisualContext';
const louvers: readonly InstanceTransform[] = [-0.2, -0.1, 0, 0.1, 0.2].map((y) => ({
  position: [-0.065, y, 0],
  rotation: [0, 0, -0.18],
}));
/** Shared repeated geometry, two LOD levels and no additional light sources/colliders. */
export function StationDetails({
  length = 12,
  width = 7,
  z = -3,
  paused = false,
}: {
  length?: number;
  width?: number;
  z?: number;
  paused?: boolean;
}) {
  const trims = useRef<InstancedMesh>(null),
    fan = useRef<Group>(null),
    phase = useRef(0);
  const { budget, reducedMotion } = useVisuals();
  const positions = useMemo(
    () => Array.from({ length: Math.ceil(length / 2) }, (_, i) => z + length / 2 - i * 2),
    [length, z],
  );
  useLayoutEffect(() => {
    const dummy = new Object3D();
    positions.forEach((p, i) => {
      for (const [j, side] of [-1, 1].entries()) {
        dummy.position.set(side * (width / 2 - 0.06), 0.18, p);
        dummy.scale.set(0.06, 0.09, 1.92);
        dummy.updateMatrix();
        trims.current?.setMatrixAt(i * 2 + j, dummy.matrix);
      }
    });
    if (trims.current) {
      trims.current.instanceMatrix.needsUpdate = true;
      trims.current.computeBoundingSphere();
    }
  }, [positions, width]);
  useFrame((_, dt) => {
    if (!paused && !reducedMotion) phase.current += Math.min(dt, 0.1) * 1.4;
    if (fan.current) fan.current.rotation.z = phase.current;
  });
  return (
    <group>
      <instancedMesh
        ref={trims}
        args={[undefined, undefined, positions.length * 2]}
        castShadow
        receiveShadow
      >
        <boxGeometry />
        <meshStandardMaterial color={palette.brass} roughness={0.9} />
      </instancedMesh>
      {positions
        .filter((_, i) => i % 2 === 0)
        .map((p) => (
          <group key={p} position={[width / 2 - 0.14, 1.7, p]}>
            <Detailed distances={[0, 10 * budget.lod]}>
              <group>
                <mesh castShadow>
                  <boxGeometry args={[0.1, 0.56, 0.72]} />
                  <meshStandardMaterial color={palette.ink} />
                </mesh>
                <StaticInstances transforms={louvers}>
                  <boxGeometry args={[0.08, 0.045, 0.6]} />
                  <meshStandardMaterial color={palette.wall} />
                </StaticInstances>
              </group>
              <mesh>
                <boxGeometry args={[0.1, 0.56, 0.72]} />
                <meshStandardMaterial color={palette.ink} />
              </mesh>
            </Detailed>
          </group>
        ))}
      <group position={[0, 2.8, z - length / 2 + 0.2]}>
        <mesh>
          <cylinderGeometry args={[0.48, 0.48, 0.1, 8]} />
          <meshStandardMaterial color={palette.ink} flatShading />
        </mesh>
        <group ref={fan}>
          {[0, 1, 2].map((i) => (
            <group key={i} rotation={[0, 0, (i * Math.PI * 2) / 3]}>
              <mesh position={[0.2, 0, 0]}>
                <boxGeometry args={[0.45, 0.11, 0.045]} />
                <meshStandardMaterial color={palette.brass} />
              </mesh>
            </group>
          ))}
        </group>
      </group>
    </group>
  );
}
