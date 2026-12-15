export type MenuAction = 'next' | 'previous' | 'increase' | 'decrease' | 'confirm' | 'back';
/** Standard Gamepad mapping. Edge-triggered so held confirm/back never repeat. */
export function gamepadActions(
  buttons: readonly boolean[],
  axes: readonly number[],
  previous: ReadonlySet<MenuAction>,
): MenuAction[] {
  const held = new Set<MenuAction>();
  if (buttons[0]) held.add('confirm');
  if (buttons[1] || buttons[9]) held.add('back');
  if (buttons[13] || (axes[1] ?? 0) > 0.55) held.add('next');
  if (buttons[12] || (axes[1] ?? 0) < -0.55) held.add('previous');
  if (buttons[15] || (axes[0] ?? 0) > 0.55) held.add('increase');
  if (buttons[14] || (axes[0] ?? 0) < -0.55) held.add('decrease');
  return [...held].filter((action) => !previous.has(action));
}
export function heldGamepadActions(
  buttons: readonly boolean[],
  axes: readonly number[],
): Set<MenuAction> {
  return new Set(gamepadActions(buttons, axes, new Set()));
}
const focusSelector =
  'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), summary, [tabindex="0"]';
export function dispatchMenuAction(action: MenuAction, onBack: () => void): void {
  if (action === 'back') {
    onBack();
    return;
  }
  const dialog = document.querySelector('dialog[open]');
  const scope = dialog ?? document;
  const current = document.activeElement;
  if (action === 'confirm') {
    if (current instanceof HTMLElement && scope.contains(current)) current.click();
    return;
  }
  const direction = action === 'next' || action === 'increase' ? 1 : -1;
  if (action === 'increase' || action === 'decrease') {
    if (current instanceof HTMLInputElement && current.type === 'range') {
      if (direction > 0) current.stepUp();
      else current.stepDown();
      current.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    if (current instanceof HTMLSelectElement) {
      current.selectedIndex =
        (current.selectedIndex + direction + current.options.length) % current.options.length;
      current.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }
    if (current instanceof HTMLElement && current.getAttribute('role') === 'tab') {
      const tabs = [
        ...(current.closest('[role="tablist"]')?.querySelectorAll<HTMLElement>('[role="tab"]') ??
          []),
      ];
      const target = tabs[(tabs.indexOf(current) + direction + tabs.length) % tabs.length];
      target?.click();
      target?.focus();
      return;
    }
  }
  const targets = [...scope.querySelectorAll<HTMLElement>(focusSelector)].filter(
    (element) => element.getClientRects().length && element.tabIndex >= 0,
  );
  const index = targets.findIndex((element) => element === current);
  targets[
    (index < 0 ? (direction > 0 ? 0 : targets.length - 1) : index + direction + targets.length) %
      targets.length
  ]?.focus();
}
