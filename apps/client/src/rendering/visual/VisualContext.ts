import { createContext, useContext } from 'react';
import { resolveVisuals, visualDefaults } from '../../config/visual';
export const VisualContext = createContext(resolveVisuals(visualDefaults));
export const useVisuals = () => useContext(VisualContext);
