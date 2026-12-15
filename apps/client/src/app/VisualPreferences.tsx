import { useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useUiStore } from '../ui/store';
import { VisualContext } from '../rendering/visual/VisualContext';
import { resolveVisuals } from '../config/visual';
export function VisualPreferences({ children }: PropsWithChildren) {
  const { quality, reducedMotion, reducedFlashes, cameraShake, adaptiveResolution } = useUiStore(
    useShallow((s) => ({
      quality: s.quality,
      adaptiveResolution: s.adaptiveResolution,
      reducedMotion: s.reducedMotion,
      reducedFlashes: s.reducedFlashes,
      cameraShake: s.cameraShake,
    })),
  );
  const [systemReduced, setSystemReduced] = useState(
    () => matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setSystemReduced(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.flashes = reducedFlashes ? 'reduced' : 'normal';
    document.documentElement.dataset.motion = reducedMotion || systemReduced ? 'reduced' : 'system';
  }, [reducedFlashes, reducedMotion, systemReduced]);
  const value = useMemo(
    () =>
      resolveVisuals(
        { quality, reducedMotion, reducedFlashes, cameraShake, adaptiveResolution },
        systemReduced,
      ),
    [quality, reducedMotion, reducedFlashes, cameraShake, adaptiveResolution, systemReduced],
  );
  return <VisualContext value={value}>{children}</VisualContext>;
}
