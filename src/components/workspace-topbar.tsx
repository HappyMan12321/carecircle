'use client';
import { useState } from 'react';
import { Bell, Menu, ChevronRight } from 'lucide-react';
import { Avatar } from '@/components/ui/primitives';
import { api } from '@/lib/api';
import type { Notification } from '@/types/domain';
export function WorkspaceTopbar({
  setMobile,
  view,
  person,
  demo,
  onError,
}: {
  setMobile: (v: boolean) => void;
  view: string;
  person: string;
  demo: boolean;
  onError: (v: string) => void;
}) {
  const [notifications, setNotifications] = useState<Notification[] | null>(null),
    [notificationOpen, setNotificationOpen] = useState(false);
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
        <span>Your shared space</span>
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
            onClick={async () => {
              setNotificationOpen(!notificationOpen);
              if (!notificationOpen) {
                try {
                  setNotifications(demo ? [] : await api<Notification[]>('notifications'));
                } catch (e) {
                  onError(e instanceof Error ? e.message : 'Unable to load notifications.');
                }
              }
            }}
          >
            <Bell size={19} />
            {notifications?.some((n) => !n.read_at) && <i />}
          </button>
          {notificationOpen && (
            <section className="notification-popover">
              <h3>Notifications</h3>
              {notifications === null ? (
                <p>Loading…</p>
              ) : !notifications.length ? (
                <p>You’re all caught up.</p>
              ) : (
                notifications.map((n) => (
                  <div className="notification-item" key={n.id}>
                    <p>{n.message}</p>
                    {n.read_at ? (
                      <small>Read</small>
                    ) : (
                      <button
                        className="text-btn"
                        onClick={async () => {
                          try {
                            await api(`notifications/${n.id}`, 'PATCH', { read: true });
                            setNotifications(
                              notifications.map((item) =>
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
