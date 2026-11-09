'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bell, Menu, ChevronRight, Plus } from 'lucide-react';
import { Avatar } from '@/components/ui/primitives';
import { autoRefresh } from '@/lib/auto-refresh';
import { api } from '@/lib/api';
import type { Notification } from '@/types/domain';
export function WorkspaceTopbar({
  setMobile,
  view,
  person,
  circleName,
  demo,
  onError,
  onCreate,
}: {
  setMobile: (v: boolean) => void;
  view: string;
  person: string;
  circleName?: string;
  demo: boolean;
  onError: (v: string) => void;
  onCreate?: () => void;
}) {
  const [notifications, setNotifications] = useState<Notification[] | null>(null),
    [notificationOpen, setNotificationOpen] = useState(false),
    [notificationError, setNotificationError] = useState('');
  const request = useRef(0);
  const refresh = useCallback(async () => {
    if (document.visibilityState !== 'visible') return;
    const version = ++request.current;
    try {
      const items = demo ? [] : await api<Notification[]>('notifications');
      if (request.current !== version) return;
      setNotifications(items);
      setNotificationError('');
    } catch {
      if (request.current === version)
        setNotificationError('Notifications could not be checked. Try again.');
    }
  }, [demo]);
  useEffect(() => {
    const timer = setTimeout(() => void refresh(), 0);
    const stop = autoRefresh(() => void refresh());
    return () => {
      clearTimeout(timer);
      stop();
      // Invalidate in-flight responses when this workspace unmounts.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      request.current++;
    };
  }, [refresh]);
  const unread = notifications?.filter((n) => !n.read_at).length || 0;
  return (
    <header className="topbar">
      <div className="breadcrumbs">
        <button
          className="icon-btn mobile-menu"
          aria-label="Open navigation"
          onClick={() => setMobile(true)}
        >
          <Menu size={21} />
        </button>
        <span title={circleName}>{circleName || 'CareCircle'}</span>
        <ChevronRight size={13} />
        <strong>
          {view === 'overview'
            ? 'Overview'
            : view === 'members'
              ? 'Your circle'
              : view.charAt(0).toUpperCase() + view.slice(1)}
        </strong>
      </div>
      <div className="topbar-actions">
        {onCreate && (
          <button
            className="btn primary workspace-create"
            aria-label={view === 'appointments' ? 'Create an appointment' : 'Create a task'}
            onClick={onCreate}
          >
            <Plus size={18} />
            <span>{view === 'appointments' ? 'New appointment' : 'New task'}</span>
          </button>
        )}
        <span className="topbar-date">
          {new Date().toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
          })}
        </span>
        <div className="notification-wrapper">
          <button
            className="icon-btn notification-button"
            aria-label="Notifications"
            aria-expanded={notificationOpen}
            title={notificationError || `${unread} unread notifications`}
            onClick={() => {
              setNotificationOpen(!notificationOpen);
              if (!notificationOpen) void refresh();
            }}
          >
            <Bell size={19} />
            {unread > 0 && <i aria-hidden="true" />}
            {notificationError && (
              <span className="notification-warning" aria-hidden="true">
                !
              </span>
            )}
          </button>
          {notificationOpen && (
            <section className="notification-popover">
              <h3>Notifications {unread > 0 ? `(${unread} unread)` : ''}</h3>
              <p className="muted">
                Reminders appear here while you use CareCircle. No email or phone alerts are sent.
              </p>
              {notificationError && (
                <div role="alert">
                  <p>{notificationError}</p>
                  <button className="text-btn" onClick={() => void refresh()}>
                    Try again
                  </button>
                </div>
              )}
              {notifications === null && !notificationError ? (
                <p>Loading…</p>
              ) : notifications?.length === 0 && !notificationError ? (
                <p>You’re all caught up.</p>
              ) : (
                notifications?.map((n) => (
                  <div className="notification-item" key={n.id}>
                    <p>{n.message}</p>
                    <small>
                      {new Date(n.created_at).toLocaleString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </small>
                    {n.circle_id && (
                      <Link
                        className="text-btn"
                        onClick={() => setNotificationOpen(false)}
                        href={`/circles/${n.circle_id}/${['transportation_gap', 'appointment_reminder'].includes(n.kind) ? 'appointments' : 'tasks'}`}
                      >
                        View{' '}
                        {['transportation_gap', 'appointment_reminder'].includes(n.kind)
                          ? 'appointments'
                          : 'tasks'}
                      </Link>
                    )}
                    {n.read_at ? (
                      <small>Read</small>
                    ) : (
                      <button
                        className="text-btn"
                        onClick={async () => {
                          try {
                            request.current++;
                            await api(`notifications/${n.id}`, 'PATCH', { read: true });
                            request.current++;
                            setNotifications((previous) =>
                              (previous || []).map((item) =>
                                item.id === n.id
                                  ? { ...item, read_at: new Date().toISOString() }
                                  : item,
                              ),
                            );
                          } catch (e) {
                            onError(e instanceof Error ? e.message : 'Unable to mark read.');
                          }
                        }}
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                ))
              )}
            </section>
          )}
        </div>
        <span className="topbar-divider" />
        <Avatar name={person} size="small" />
      </div>
    </header>
  );
}
