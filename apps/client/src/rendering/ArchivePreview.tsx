import { useMemo } from 'react';
import { PerspectiveCamera } from '@react-three/drei';
import { liteConfig } from '@da-hanh/content';
import type { LiteKit } from '@da-hanh/shared';
import type { PlayerState } from '@da-hanh/game-core';
import { ArchiveEnvironment, type ArchiveLabels } from './ArchiveEnvironment';
import { ArchiveShell } from './ArchiveSurfaces';
import { ArchiveLighting } from './ArchiveLighting';
import { ArtCanvas } from './visual/ArtCanvas';
import { NightshiftInvestigator, type ModelStatus } from './visual/NightshiftAssets';
import type { InvestigatorExpression, InvestigatorView } from './visual/InvestigatorPresentation';
import { VisualContext, useVisuals } from './visual/VisualContext';
import { qualityPresets } from '../config/visual';

function Operator({
  kit,
  view,
  pose,
  expression,
  onStatus,
}: {
  kit: LiteKit;
  view: InvestigatorView;
  pose: PlayerState;
  expression: InvestigatorExpression;
  onStatus?: ((status: ModelStatus) => void) | undefined;
}) {
  const angle =
    view === 'side' ? Math.PI / 2 : view === 'back' ? Math.PI : view === 'face' ? 0 : 0.2;
  return (
    <group position={[0, 0, 1.5]} rotation={[0, angle, 0]}>
      <NightshiftInvestigator state={pose} expression={expression} onStatus={onStatus} />
      <group visible={pose === 'Carrying' || pose === 'Capturing'} position={[0, 1.2, 0.45]}>
        <mesh>
          <boxGeometry args={[0.54, 0.28, 0.28]} />
          <meshStandardMaterial
            color={pose === 'Capturing' ? '#85c9b6' : kit === 'quiet' ? '#39625e' : '#8d6e45'}
            roughness={0.75}
          />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.19, 0, 0.145]}>
            <boxGeometry args={[0.035, 0.29, 0.018]} />
            <meshStandardMaterial color="#c8b78f" />
          </mesh>
        ))}
      </group>
    </group>
  );
}
/** A portrait in the archive entry. Owns only presentation; changing kit never starts a run. */
export default function ArchivePreview({
  labels,
  kit,
  view = 'front',
  pose = 'Idle',
  expression = 'neutral',
  fieldLighting = false,
  onStatus,
}: {
  labels: ArchiveLabels;
  kit: LiteKit;
  view?: InvestigatorView;
  pose?: PlayerState;
  expression?: InvestigatorExpression;
  fieldLighting?: boolean;
  onStatus?: ((status: ModelStatus) => void) | undefined;
}) {
  const preferences = useVisuals();
  const visuals = useMemo(
    () => ({
      ...preferences,
      quality: fieldLighting ? ('low' as const) : ('medium' as const),
      budget: qualityPresets.low,
      adaptiveResolution: false,
    }),
    [preferences, fieldLighting],
  );
  const geometry = useMemo(
    () =>
      [liteConfig.map.floor, ...liteConfig.map.boxes]
        .filter((e) => e.kind !== 'door')
        .map((e) => ({ ...e, kind: 'solid' as const })),
    [],
  );
  return (
    <VisualContext value={visuals}>
      <ArtCanvas frameloop={visuals.reducedMotion ? 'demand' : 'always'} aria-hidden="true">
        <PerspectiveCamera
          key={view}
          makeDefault
          position={view === 'face' ? [0, 1.72, 2.6] : [0.7, 1.42, 5.7]}
          fov={34}
          onUpdate={(camera) => camera.lookAt(0, view === 'face' ? 1.68 : 0.98, 1.5)}
        />
        <color attach="background" args={['#14272a']} />
        <fog attach="fog" args={['#14272a', 4, 15]} />
        <ArchiveLighting portrait={!fieldLighting} />
        <ArchiveShell geometry={geometry} />
        <ArchiveEnvironment geometry={geometry} labels={labels} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.013, 1.5]}>
          <circleGeometry args={[0.44, 40]} />
          <meshBasicMaterial color="#101c21" transparent opacity={0.52} depthWrite={false} />
        </mesh>
        <Operator kit={kit} view={view} pose={pose} expression={expression} onStatus={onStatus} />
      </ArtCanvas>
    </VisualContext>
  );
}
