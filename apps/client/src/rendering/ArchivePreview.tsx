import { useMemo } from 'react';
import { PerspectiveCamera } from '@react-three/drei';
import { liteConfig } from '@da-hanh/content';
import { ArchiveEnvironment, type ArchiveLabels } from './ArchiveEnvironment';
import { ArtCanvas } from './visual/ArtCanvas';
import { StaticInstances } from './visual/StaticInstances';
import { CharacterRig } from './visual/CharacterRig';
import { VisualContext, useVisuals } from './visual/VisualContext';
import { qualityPresets } from '../config/visual';

/** A static view of the actual archive kit; no second simulation, audio or input owner. */
export default function ArchivePreview({ labels }: { labels: ArchiveLabels }) {
  const preferences = useVisuals();
  const visuals = useMemo(
    () => ({
      ...preferences,
      quality: 'low' as const,
      budget: qualityPresets.low,
      adaptiveResolution: false,
    }),
    [preferences],
  );
  const geometry = useMemo(
    () =>
      [liteConfig.map.floor, ...liteConfig.map.boxes]
        .filter((e) => e.kind !== 'door')
        .map((e) => ({ ...e, kind: 'solid' as const })),
    [],
  );
  const clusters = useMemo(
    () =>
      [...new Set(geometry.map((e) => e.color))].map((color) => ({
        color,
        transforms: geometry
          .filter((e) => e.color === color)
          .map((e) => ({ position: e.position, scale: e.size })),
      })),
    [geometry],
  );
  return (
    <VisualContext value={visuals}>
      <ArtCanvas frameloop="demand" aria-hidden="true" camera={{ position: [8.4, 2.6, 7.2] }}>
        <PerspectiveCamera
          makeDefault
          position={[8.4, 2.6, 7.2]}
          rotation={[-0.1, 0.76, 0]}
          fov={59}
        />
        <color attach="background" args={['#101d26']} />
        <fog attach="fog" args={['#101d26', 10, 32]} />
        <hemisphereLight args={['#b1d8d2', '#26303b', 1.15]} />
        <directionalLight position={[3, 8, 5]} color="#e9cc9d" intensity={1.8} />
        {clusters.map(({ color, transforms }) => (
          <StaticInstances key={color} transforms={transforms}>
            <boxGeometry />
            <meshStandardMaterial color={color} roughness={1} />
          </StaticInstances>
        ))}
        <ArchiveEnvironment geometry={geometry} labels={labels} />
        <group position={[4.2, 0.92, 2.1]} rotation={[0, -2.6, 0]}>
          <CharacterRig />
        </group>
      </ArtCanvas>
    </VisualContext>
  );
}
