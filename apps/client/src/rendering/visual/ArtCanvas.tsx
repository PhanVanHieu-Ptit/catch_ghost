import { lazy, Suspense, type ComponentProps } from 'react';
import { Canvas } from '@react-three/fiber';
import { ACESFilmicToneMapping } from 'three';
import { useVisuals, VisualContext } from './VisualContext';
import { palette } from '../../config/visual';
import { auditEnabled } from '../../performance/frame-observations';
import { RenderAudit } from '../../performance/RenderAudit';
import { AdaptiveQuality } from './AdaptiveQuality';
const SelectiveBloom = lazy(() => import('./SelectiveBloom'));

export function ArtCanvas({ children, ...props }: ComponentProps<typeof Canvas>) {
  const visuals = useVisuals();
  return (
    <Canvas
      {...props}
      shadows={visuals.budget.shadows}
      dpr={[visuals.adaptiveResolution ? 0.65 : 1, visuals.budget.dpr]}
      gl={{
        antialias: visuals.quality !== 'low',
        toneMapping: ACESFilmicToneMapping,
        toneMappingExposure: 1.12,
      }}
    >
      <VisualContext value={visuals}>
        {children}
        {auditEnabled && <RenderAudit />}
        {visuals.budget.bloom && (
          <Suspense fallback={null}>
            <SelectiveBloom />
          </Suspense>
        )}
        <AdaptiveQuality />
      </VisualContext>
    </Canvas>
  );
}
export function Atmosphere({
  far = 48,
  lights = true,
  reservedLights = 0,
}: {
  far?: number;
  lights?: boolean;
  reservedLights?: number;
}) {
  const { budget } = useVisuals();
  const pointCount = Math.max(0, budget.lights - reservedLights);
  return (
    <>
      <color attach="background" args={[palette.night]} />
      <fog attach="fog" args={[palette.night, far * 0.28, far]} />
      <hemisphereLight args={['#b8d5d0', '#28303e', 1.35]} />
      <directionalLight
        position={[3, 9, 4]}
        color="#ffdfaf"
        intensity={2.1}
        castShadow={budget.shadows}
        shadow-mapSize={[budget.shadowMap, budget.shadowMap]}
        shadow-camera-left={-24}
        shadow-camera-right={24}
        shadow-camera-top={24}
        shadow-camera-bottom={-24}
        shadow-normalBias={0.04}
      />
      {lights && pointCount > 0 && (
        <pointLight position={[-2, 2.8, 1]} color={palette.brass} intensity={16} distance={11} />
      )}
      {lights && pointCount > 1 && (
        <pointLight position={[0, 2.6, -5]} color={palette.stable} intensity={12} distance={9} />
      )}
      {lights && pointCount > 2 && (
        <pointLight position={[0, 1.6, -9]} color={palette.resonance} intensity={6} distance={5} />
      )}
    </>
  );
}
