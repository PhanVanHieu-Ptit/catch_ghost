import { useEffect } from 'react';
import { useUiStore } from '../ui/store';
import type { InputManager } from '../input/InputManager';
export function useInputPreferences(input: InputManager): void {
  const bindings = useUiStore((s) => s.bindings);
  const sensitivity = useUiStore((s) => s.sensitivity);
  useEffect(() => {
    input.reset();
    Object.assign(input.bindings, structuredClone(bindings));
    input.setSensitivity(sensitivity);
  }, [input, bindings, sensitivity]);
}
