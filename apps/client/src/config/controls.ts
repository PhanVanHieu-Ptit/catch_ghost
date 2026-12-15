export const defaultBindings = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  crouch: ['ControlLeft', 'ControlRight'],
  jump: ['Space'],
  interact: ['KeyE'],
  drop: ['KeyG'],
  place: ['KeyV'],
  rotate: ['KeyR'],
  rotateBack: ['KeyT'],
  inspect: ['KeyI'],
  use: ['KeyU'],
} satisfies Record<string, string[]>;
export type InputAction = keyof typeof defaultBindings;
export type Bindings = Record<InputAction, string[]>;

export const inputActions = Object.keys(defaultBindings) as InputAction[];
export function parseBindings(raw: unknown): Bindings {
  const fallback = () => structuredClone(defaultBindings);
  if (!raw || typeof raw !== 'object') return fallback();
  const result = {} as Bindings;
  const used = new Set<string>();
  for (const action of inputActions) {
    const codes = (raw as Record<string, unknown>)[action];
    if (!Array.isArray(codes) || codes.length < 1 || codes.length > 2) return fallback();
    for (const code of codes) {
      if (
        typeof code !== 'string' ||
        !/^(Key[A-Z]|Digit[0-9]|Space|Shift(Left|Right)|Control(Left|Right)|Alt(Left|Right)|Arrow(Up|Down|Left|Right))$/.test(
          code,
        ) ||
        used.has(code)
      )
        return fallback();
      used.add(code);
    }
    result[action] = [...codes] as string[];
  }
  return result;
}

export function rebindKeys(bindings: Bindings, action: InputAction, code: string): Bindings | null {
  if (
    !/^(Key[A-Z]|Digit[0-9]|Space|Shift(Left|Right)|Control(Left|Right)|Alt(Left|Right)|Arrow(Up|Down|Left|Right))$/.test(
      code,
    ) ||
    inputActions.some((other) => other !== action && bindings[other].includes(code))
  )
    return null;
  return { ...bindings, [action]: [code] };
}
