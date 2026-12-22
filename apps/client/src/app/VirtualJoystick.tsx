import { useEffect, useRef, type PointerEvent } from 'react';
import type { JoystickInput } from '../contracts/LiteSession.js';

/** Pointer capture keeps this stick independent of the look finger and action buttons. */
export function VirtualJoystick({
  input,
  label,
  disabled,
}: {
  input: JoystickInput;
  label: string;
  disabled: boolean;
}) {
  const owner = useRef<number | null>(null);
  const knob = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const reset = () => {
      if (owner.current !== null) input.release(owner.current);
      owner.current = null;
      if (knob.current) knob.current.style.transform = '';
    };
    if (disabled) reset();
    window.addEventListener('blur', reset);
    window.addEventListener('resize', reset);
    document.addEventListener('visibilitychange', reset);
    return () => {
      reset();
      window.removeEventListener('blur', reset);
      window.removeEventListener('resize', reset);
      document.removeEventListener('visibilitychange', reset);
    };
  }, [input, disabled]);
  const update = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled || owner.current !== event.pointerId) return;
    const box = event.currentTarget.getBoundingClientRect();
    let x = (event.clientX - box.x - box.width / 2) / (box.width / 2);
    let z = (event.clientY - box.y - box.height / 2) / (box.height / 2);
    const length = Math.max(1, Math.hypot(x, z));
    x /= length;
    z /= length;
    input.joystick(event.pointerId, x, z);
    if (knob.current) knob.current.style.transform = `translate(${x * 30}px, ${z * 30}px)`;
  };
  const release = (event: PointerEvent<HTMLDivElement>) => {
    if (owner.current !== event.pointerId) return;
    owner.current = null;
    input.release(event.pointerId);
    if (knob.current) knob.current.style.transform = '';
  };
  return (
    <div
      className="engine-joystick"
      role="group"
      aria-label={label}
      aria-disabled={disabled}
      data-testid="virtual-joystick"
      onPointerDown={(event) => {
        if (disabled || owner.current !== null) return;
        event.preventDefault();
        owner.current = event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);
        update(event);
      }}
      onPointerMove={update}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      <span ref={knob} aria-hidden="true">
        +
      </span>
    </div>
  );
}
