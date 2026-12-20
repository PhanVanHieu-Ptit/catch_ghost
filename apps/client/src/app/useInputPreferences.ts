import { useEffect } from 'react';
import { useUiStore } from '../ui/store';
import type { InputPreferences } from '../contracts/LiteSession.js';
export function useInputPreferences(input: InputPreferences): void {
  const bindings = useUiStore((s) => s.bindings);
  const sensitivity = useUiStore((s) => s.sensitivity);
  useEffect(() => {
    input.reset();
    Object.assign(input.bindings, structuredClone(bindings));
    input.setSensitivity(sensitivity);
  }, [input, bindings, sensitivity]);
}
