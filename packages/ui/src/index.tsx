import type { PropsWithChildren } from 'react';

/** Presentation only: the app supplies translated copy and domain state. */
export function StatusPanel({ title, children }: PropsWithChildren<{ title: string }>) {
  return (
    <section className="dh-panel" aria-label={title}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}
