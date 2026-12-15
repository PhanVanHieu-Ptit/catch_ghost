import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { AdaptiveResolution } from '../../config/adaptiveResolution';
import { useVisuals } from './VisualContext';
/** Updates only framebuffer density, never the selected preset or simulation clock. */
export function AdaptiveQuality() {
  const { adaptiveResolution, budget } = useVisuals();
  const setDpr = useThree((state) => state.setDpr);
  const controller = useRef<AdaptiveResolution | null>(null);
  useEffect(() => {
    const media = matchMedia('(pointer: coarse)');
    const configure = () => {
      const cap = Math.min(window.devicePixelRatio || 1, budget.dpr);
      controller.current = adaptiveResolution
        ? new AdaptiveResolution(cap, media.matches ? 30 : 60)
        : null;
      setDpr(cap);
    };
    configure();
    media.addEventListener('change', configure);
    window.addEventListener('resize', configure);
    return () => {
      controller.current = null;
      media.removeEventListener('change', configure);
      window.removeEventListener('resize', configure);
    };
  }, [adaptiveResolution, budget.dpr, setDpr]);
  useFrame((_, delta) => {
    if (document.hidden) return;
    const next = controller.current?.sample(delta);
    if (next !== null && next !== undefined) setDpr(next);
  }, -900);
  return null;
}
