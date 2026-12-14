import { useEffect, useState, type PropsWithChildren } from 'react';
import { useUiStore } from '../ui/store';
import { VisualContext } from '../rendering/visual/VisualContext';
import { resolveVisuals } from '../config/visual';
export function VisualPreferences({ children }: PropsWithChildren) {
  const { quality, reducedMotion, reducedFlashes, cameraShake } = useUiStore();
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
  return (
    <VisualContext
      value={resolveVisuals({ quality, reducedMotion, reducedFlashes, cameraShake }, systemReduced)}
    >
      {children}
    </VisualContext>
  );
}
