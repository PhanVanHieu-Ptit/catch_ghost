import {
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type PropsWithChildren,
  type ReactNode,
} from 'react';
export { breakpoints } from './tokens.js';

export type IconName =
  | 'signal'
  | 'arrow'
  | 'station'
  | 'person'
  | 'mission'
  | 'settings'
  | 'bag'
  | 'close'
  | 'check'
  | 'eye'
  | 'bolt'
  | 'sound'
  | 'pause'
  | 'back'
  | 'help';
const paths: Record<IconName, ReactNode> = {
  signal: (
    <>
      <path d="M3 15v5m6-10v10m6-15v15m6-18v18" />
    </>
  ),
  arrow: (
    <>
      <path d="M4 12h16m-6-6 6 6-6 6" />
    </>
  ),
  station: (
    <>
      <path d="m3 9 9-6 9 6v12H3Zm5 12v-8h8v8M2 9h20" />
    </>
  ),
  person: (
    <>
      <circle cx="12" cy="7" r="4" />
      <path d="M4 21v-3a8 8 0 0 1 16 0v3" />
    </>
  ),
  mission: (
    <>
      <path d="M5 3h14v18H5ZM9 7h6M9 11h6M9 15h3" />
    </>
  ),
  settings: (
    <>
      <path d="M4 6h16M4 12h16M4 18h16" />
      <path d="M8 3v6m8 0v6m-6 0v6" />
    </>
  ),
  bag: (
    <>
      <path d="M4 8h16v13H4Zm4 0V4h8v4M4 13h16m-10-2v4h4v-4" />
    </>
  ),
  close: <path d="m6 6 12 12M6 18 18 6" />,
  check: <path d="m4 12 5 5L20 6" />,
  eye: (
    <>
      <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  bolt: <path d="m13 2-9 12h7l-1 8 10-12h-7Z" />,
  sound: (
    <>
      <path d="m11 4-6 5H2v6h3l6 5ZM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14" />
    </>
  ),
  pause: <path d="M8 4v16m8-16v16" />,
  back: <path d="M20 12H4m6-6-6 6 6 6" />,
  help: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9 9a3 3 0 1 1 5 2c-2 1-2 2-2 3m0 3h.01" />
    </>
  ),
};
export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}
export function GameButton({
  variant = 'secondary',
  className = '',
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
}) {
  return (
    <button type="button" className={`dh-button dh-button--${variant} ${className}`} {...props}>
      {children}
    </button>
  );
}
export function GamePanel({
  title,
  eyebrow,
  children,
  className = '',
}: PropsWithChildren<{ title?: string; eyebrow?: string; className?: string }>) {
  return (
    <section className={`dh-panel ${className}`} aria-label={title}>
      {eyebrow && <p className="dh-eyebrow">{eyebrow}</p>}
      {title && <h2>{title}</h2>}
      {children}
    </section>
  );
}
export const StatusPanel = GamePanel;
export function StatusIndicator({
  children,
  tone = 'teal',
}: PropsWithChildren<{ tone?: 'teal' | 'amber' | 'violet' | 'danger' }>) {
  return (
    <span className={`dh-status dh-tone-${tone}`}>
      <span aria-hidden="true">{tone === 'danger' ? '!' : tone === 'amber' ? '◇' : '●'}</span>
      <span>{children}</span>
    </span>
  );
}
export function GameProgressBar({
  label,
  value,
  max = 100,
  tone = 'teal',
}: {
  label: string;
  value?: number;
  max?: number;
  tone?: 'teal' | 'amber' | 'violet';
}) {
  const safeMax = Number.isFinite(max) && max > 0 ? max : 100;
  const safeValue =
    value === undefined
      ? undefined
      : Math.min(safeMax, Math.max(0, Number.isFinite(value) ? value : 0));
  return (
    <div className={`dh-progress dh-tone-${tone}`}>
      <div className="dh-progress-label">
        <span>{label}</span>
        {safeValue !== undefined && <span>{Math.round((safeValue / safeMax) * 100)}%</span>}
      </div>
      <div
        className="dh-progress-track"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        {...(safeValue === undefined ? {} : { 'aria-valuenow': safeValue })}
      >
        <span
          style={{ width: safeValue === undefined ? '36%' : `${(safeValue / safeMax) * 100}%` }}
        />
      </div>
    </div>
  );
}
export function GameModal({
  open,
  title,
  closeLabel,
  onClose,
  children,
}: PropsWithChildren<{ open: boolean; title: string; closeLabel: string; onClose(): void }>) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || !open) return;
    const previous = document.activeElement;
    dialog.showModal();
    dialog.querySelector<HTMLElement>('[autofocus]')?.focus();
    return () => {
      dialog.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, [open]);
  return (
    <dialog
      ref={ref}
      className="dh-modal"
      aria-labelledby={id}
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return;
        const targets = [
          ...event.currentTarget.querySelectorAll<HTMLElement>(
            'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]',
          ),
        ].filter((target) => target.getClientRects().length && target.tabIndex >= 0);
        const first = targets[0];
        const last = targets.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          const box = event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < box.left ||
            event.clientX > box.right ||
            event.clientY < box.top ||
            event.clientY > box.bottom
          )
            onClose();
        }
      }}
    >
      <div className="dh-modal-heading">
        <h2 id={id}>{title}</h2>
        <GameButton variant="ghost" aria-label={closeLabel} onClick={onClose}>
          <Icon name="close" />
        </GameButton>
      </div>
      {children}
    </dialog>
  );
}
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm(): void;
  onClose(): void;
}) {
  return (
    <GameModal open={open} title={title} closeLabel={cancelLabel} onClose={onClose}>
      <p>{description}</p>
      <div className="dh-actions">
        <GameButton autoFocus onClick={onClose}>
          {cancelLabel}
        </GameButton>
        <GameButton variant="danger" onClick={onConfirm}>
          {confirmLabel}
        </GameButton>
      </div>
    </GameModal>
  );
}
export function GameTooltip({ label, children }: PropsWithChildren<{ label: string }>) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <span
      className="dh-tooltip"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        className="dh-tooltip-trigger"
        type="button"
        aria-describedby={id}
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen(true)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.stopPropagation();
            setOpen(false);
          }
        }}
      >
        {children}
      </button>
      <span role="tooltip" id={id} className={open ? 'is-open' : ''}>
        {label}
      </span>
    </span>
  );
}
export function GameTabs<T extends string>({
  label,
  tabs,
  value,
  onChange,
  panelId,
}: {
  label: string;
  tabs: readonly { id: T; label: string }[];
  value: T;
  onChange(id: T): void;
  panelId: string;
}) {
  const prefix = useId();
  return (
    <div className="dh-tabs" role="tablist" aria-label={label}>
      {tabs.map((tab, index) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          id={`${prefix}-${tab.id}`}
          aria-selected={tab.id === value}
          aria-controls={panelId}
          tabIndex={tab.id === value ? 0 : -1}
          onClick={() => onChange(tab.id)}
          onKeyDown={(event) => {
            let next: number | undefined;
            if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
            if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
            if (event.key === 'Home') next = 0;
            if (event.key === 'End') next = tabs.length - 1;
            if (next !== undefined) {
              event.preventDefault();
              const item = tabs[next];
              if (item) {
                onChange(item.id);
                document.getElementById(`${prefix}-${item.id}`)?.focus();
              }
            }
          }}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
export function ItemCard({
  title,
  description,
  icon = 'bag',
  selected = false,
  onSelect,
  meta,
}: {
  title: string;
  description: string;
  icon?: IconName;
  selected?: boolean;
  onSelect(): void;
  meta?: string;
}) {
  return (
    <button
      type="button"
      className={`dh-item-card ${selected ? 'is-selected' : ''}`}
      aria-pressed={selected}
      onClick={onSelect}
    >
      <span className="dh-item-art">
        <Icon name={icon} size={42} />
      </span>
      <span className="dh-card-copy">
        <span className="dh-card-title">{title}</span>
        <span>{description}</span>
        {meta && <span className="dh-eyebrow">{meta}</span>}
      </span>
      {selected && <Icon name="check" />}
    </button>
  );
}
export function CharacterCard({
  name,
  role,
  description,
  selected,
  onSelect,
  index,
}: {
  name: string;
  role: string;
  description: string;
  selected: boolean;
  onSelect(): void;
  index: number;
}) {
  return (
    <button
      type="button"
      className={`dh-character ${selected ? 'is-selected' : ''}`}
      aria-pressed={selected}
      onClick={onSelect}
    >
      <span className={`dh-portrait portrait-${index}`} aria-hidden="true">
        <span className="dh-portrait-ring" />
        <Icon name="person" size={100} />
        <span className="dh-portrait-number">0{index + 1}</span>
      </span>
      <span className="dh-eyebrow">{role}</span>
      <span className="dh-card-title">{name}</span>
      <span>{description}</span>
      <span className="dh-character-check" aria-hidden="true">
        {selected ? '✓' : '+'}
      </span>
    </button>
  );
}
export function EquipmentSlot({
  label,
  index,
  active = false,
  onSelect,
  children,
}: PropsWithChildren<{ label: string; index: number; active?: boolean; onSelect(): void }>) {
  return (
    <button
      className={`dh-slot ${active ? 'is-selected' : ''}`}
      type="button"
      aria-label={label}
      aria-pressed={active}
      onClick={onSelect}
    >
      <span className="dh-slot-key">{index}</span>
      {children}
      <span>{label}</span>
    </button>
  );
}
export function Notification({
  title,
  children,
  dismissLabel,
  onDismiss,
  tone = 'teal',
}: PropsWithChildren<{
  title: string;
  dismissLabel: string;
  onDismiss(): void;
  tone?: 'teal' | 'amber' | 'violet';
}>) {
  return (
    <div className={`dh-notification dh-tone-${tone}`} role="status">
      <Icon name="check" />
      <div>
        <strong>{title}</strong>
        {children}
      </div>
      <GameButton variant="ghost" aria-label={dismissLabel} onClick={onDismiss}>
        <Icon name="close" />
      </GameButton>
    </div>
  );
}
export function LoadingScreen({
  title,
  description,
  label,
  children,
}: PropsWithChildren<{ title: string; description: string; label: string }>) {
  return (
    <section className="dh-loading" aria-busy="true">
      <div className="dh-loading-radar" aria-hidden="true">
        <Icon name="signal" size={48} />
      </div>
      <p className="dh-eyebrow">{label}</p>
      <h2>{title}</h2>
      <p>{description}</p>
      <GameProgressBar label={label} />
      {children}
    </section>
  );
}
export function EmptyState({
  title,
  description,
  children,
}: PropsWithChildren<{ title: string; description: string }>) {
  return (
    <section className="dh-empty">
      <Icon name="bag" size={36} />
      <h3>{title}</h3>
      <p>{description}</p>
      {children}
    </section>
  );
}
export function ErrorState({
  title,
  description,
  retryLabel,
  onRetry,
}: {
  title: string;
  description: string;
  retryLabel: string;
  onRetry(): void;
}) {
  return (
    <section className="dh-error" role="alert">
      <strong>{title}</strong>
      <p>{description}</p>
      <GameButton onClick={onRetry}>{retryLabel}</GameButton>
    </section>
  );
}
