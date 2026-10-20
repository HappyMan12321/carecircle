'use client';
import { useDraft } from '@/components/draft-protection';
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
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const initials =
    (parts.length > 1 ? [parts[0], parts[parts.length - 1]] : parts)
      .map((part) => Array.from(part)[0])
      .join('')
      .toLocaleUpperCase() || '?';
  return (
    <span className={`avatar avatar-${size} tone-${(name.codePointAt(0) || 0) % 5}`} title={name}>
      <span className="avatar-initials">{initials}</span>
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
  const draft = useDraft();
  const close = () => {
    if (draft.discard()) onClose();
  };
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
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <header>
        <h2 id={titleId}>{title}</h2>
        <button className="icon-btn" onClick={close} aria-label="Close dialog">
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
