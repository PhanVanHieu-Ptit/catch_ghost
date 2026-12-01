import { useEffect, useEffectEvent } from 'react';
import { dispatchMenuAction, gamepadActions, heldGamepadActions, type MenuAction } from './input';
export function useMenuInput(onBack: () => void, enabled = true) {
  const back = useEffectEvent(onBack);
  useEffect(() => {
    if (!enabled) return;
    const keydown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === 'Escape') {
        if (!document.querySelector('dialog[open]')) {
          event.preventDefault();
          back();
        }
        return;
      }
      const target = event.target;
      if (target instanceof HTMLElement && target.matches('input,select,textarea,[role="tab"]'))
        return;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        dispatchMenuAction(event.key === 'ArrowDown' ? 'next' : 'previous', back);
      }
    };
    window.addEventListener('keydown', keydown);
    const previous = new Map<number, Set<MenuAction>>();
    const interval = window.setInterval(() => {
      if (!document.hasFocus() || document.visibilityState !== 'visible') {
        previous.clear();
        return;
      }
      const connected = new Set<number>();
      for (const pad of navigator.getGamepads?.() ?? []) {
        if (!pad || pad.mapping !== 'standard') continue;
        connected.add(pad.index);
        const buttons = pad.buttons.map((button) => button.pressed);
        for (const action of gamepadActions(
          buttons,
          pad.axes,
          previous.get(pad.index) ?? new Set(),
        ))
          dispatchMenuAction(action, () => {
            const dialog = document.querySelector<HTMLDialogElement>('dialog[open]');
            if (dialog) dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
            else back();
          });
        previous.set(pad.index, heldGamepadActions(buttons, pad.axes));
      }
      for (const index of previous.keys()) if (!connected.has(index)) previous.delete(index);
    }, 80);
    return () => {
      window.removeEventListener('keydown', keydown);
      window.clearInterval(interval);
    };
  }, [enabled]);
}
