/** Standard mapping only; dead zones and elapsed time make look independent of render rate. */
export function gamepadIntent(pad: Pick<Gamepad, 'axes' | 'buttons'>, seconds: number) {
  const axis = (i: number) => {
    const n = pad.axes[i] ?? 0;
    return Number.isFinite(n) && Math.abs(n) > 0.18 ? Math.max(-1, Math.min(1, n)) : 0;
  };
  const pressed = (i: number) => pad.buttons[i]?.pressed ?? false;
  return {
    x: axis(0),
    z: axis(1),
    lookX: axis(2) * 900 * Math.min(0.05, Math.max(0, seconds)),
    lookY: axis(3) * 900 * Math.min(0.05, Math.max(0, seconds)),
    jump: pressed(0),
    interact: pressed(2),
    sprint: pressed(10),
    crouch: pressed(1),
    drop: pressed(3),
  };
}
