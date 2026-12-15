import { StaticInstances, type InstanceTransform } from './StaticInstances';
import { palette } from '../../config/visual';
const screws: readonly InstanceTransform[] = [-1, 1].flatMap((x) =>
  [-1, 1].map((y) => ({ position: [x * 0.32, y * 0.32, -0.51] as const })),
);
const knobs: readonly InstanceTransform[] = [-0.2, 0.2].map((x) => ({
  position: [x, -0.25, -0.51],
  rotation: [Math.PI / 2, 0, 0],
}));
/** Fits within the normalized authored collider; no decorative geometry becomes an interactable. */
export function FixtureDetails({ kind }: { kind: string }) {
  const device = kind === 'device' || kind === 'door-switch';
  return (
    <group>
      <mesh position={[0, 0, -0.49]}>
        <boxGeometry args={[0.72, 0.72, 0.02]} />
        <meshStandardMaterial color={palette.ink} roughness={0.95} />
      </mesh>
      {device ? (
        <>
          <mesh position={[0, 0.1, -0.51]} userData={{ bloom: true }}>
            <boxGeometry args={[0.52, 0.27, 0.025]} />
            <meshStandardMaterial
              color={palette.stable}
              emissive={palette.stable}
              emissiveIntensity={1.2}
            />
          </mesh>
          <StaticInstances transforms={knobs}>
            <cylinderGeometry args={[0.09, 0.09, 0.04, 6]} />
            <meshStandardMaterial color={palette.brass} flatShading />
          </StaticInstances>
        </>
      ) : (
        <>
          <mesh position={[0, 0, -0.51]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.19, 0.035, 4, 6]} />
            <meshStandardMaterial color={palette.brass} roughness={0.7} />
          </mesh>
          <mesh position={[0.15, 0.2, -0.515]}>
            <boxGeometry args={[0.15, 0.2, 0.025]} />
            <meshStandardMaterial color={palette.paper} />
          </mesh>
        </>
      )}
      <StaticInstances transforms={screws}>
        <boxGeometry args={[0.04, 0.04, 0.025]} />
        <meshStandardMaterial color={palette.brass} />
      </StaticInstances>
    </group>
  );
}
