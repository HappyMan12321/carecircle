'use client';
import { CircleHelp, HeartHandshake, X } from 'lucide-react';
import { useEffect, useRef, useId } from 'react';
export function Logo({ small = false }: { small?: boolean }) {
  return (
    <span className={`brand ${small ? 'small' : ''}`}>
      <span className="brand-mark" aria-hidden="true">
        <HeartHandshake size={small ? 22 : 26} />
      </span>
      <span>
        CareCircle<span className="brand-dot">.</span>
      </span>
    </span>
  );
}
export function Avatar({
  name,
  size = 'normal',
}: {
  name: string;
  size?: 'normal' | 'small' | 'large';
}) {
  return (
    <span className={`avatar avatar-${size} tone-${name.charCodeAt(0) % 5}`} title={name}>
      {name
        .split(' ')
        .map((x) => x[0])
        .slice(0, 2)
        .join('')}
    </span>
  );
}
export function Empty({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="empty">
      <CircleHelp size={26} />
      <h3>{title}</h3>
      <p>{detail}</p>
    </div>
  );
}
export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const node = ref.current;
    node?.showModal();
    node?.querySelector<HTMLElement>('input:not([type="hidden"]), select, textarea')?.focus();
    return () => node?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby={titleId}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <header>
        <h2 id={titleId}>{title}</h2>
        <button className="icon-btn" onClick={onClose} aria-label="Close dialog">
          <X size={20} />
        </button>
      </header>
      {children}
    </dialog>
  );
}
export const safety =
  'CareCircle helps families coordinate everyday responsibilities. It does not provide medical advice or emergency monitoring. Contact qualified professionals or emergency services when appropriate.';
export function Safety() {
  return <p className="safety">{safety}</p>;
}
export function formatDate(
  value: string | null,
  options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' },
) {
  return value ? new Date(value).toLocaleString('en-US', options) : 'No due date';
}
export const statusLabel = (value: string) =>
  ({
    in_progress: 'In progress',
    needs_help: 'Needs help',
    unassigned: 'Unassigned',
    open: 'Open',
    completed: 'Completed',
    cancelled: 'Cancelled',
  })[value] || value;
export type Mutation = (path: string, method: string, body?: unknown) => Promise<void>;
