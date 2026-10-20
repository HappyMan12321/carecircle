'use client';
import { useDraft } from '@/components/draft-protection';
import { useEffect, useState } from 'react';
import { MessageCircle, Plus } from 'lucide-react';
import { api } from '@/lib/api';
import type { Activity, CircleData, Task, Appointment } from '@/types/domain';
import { Avatar, formatDate, type Mutation, Empty } from '@/components/ui/primitives';
export function ActivityFeed({
  data,
  mutate,
  onTask,
  onAppointment,
}: {
  data: CircleData;
  mutate: Mutation;
  onTask: (task: Task) => void;
  onAppointment: (a: Appointment) => void;
}) {
  const draft = useDraft();
  const [older, setOlder] = useState<Activity[]>([]),
    [hasMore, setHasMore] = useState(data.activity.length === 100),
    [historyError, setHistoryError] = useState(''),
    [historyBusy, setHistoryBusy] = useState(false);
  // Keep previously viewed entries when automatic refresh shifts the newest page.
  useEffect(() => {
    const timer = setTimeout(
      () =>
        setOlder((previous) => [
          ...new Map([...previous, ...data.activity].map((event) => [event.id, event])).values(),
        ]),
      0,
    );
    return () => clearTimeout(timer);
  }, [data.activity]);
  const events = [...new Map([...older, ...data.activity].map((a) => [a.id, a])).values()].sort(
    (a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id),
  );
  const [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false);
  return (
    <section className="panel activity-panel">
      <div className="panel-heading">
        <div>
          <h2>The circle’s story</h2>
          <p>Small acts of care, all in one place.</p>
        </div>
        <MessageCircle size={21} />
      </div>
      <form
        className="update-form"
        onChange={draft.changed}
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            await mutate('activity', 'POST', { message });
            draft.saved();
            setMessage('');
          } catch {
            /* Global feedback displays the error. */
          } finally {
            setBusy(false);
          }
        }}
      >
        <label htmlFor="coordination-update">Share a coordination update</label>
        <div>
          <textarea
            rows={3}
            id="coordination-update"
            required
            maxLength={1000}
            placeholder="Anything your circle should know?"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
          <button className="btn primary" disabled={busy}>
            <Plus size={15} />
            {busy ? 'Posting…' : 'Post'}
          </button>
        </div>
      </form>
      <p className="muted">Showing {events.length} updates.</p>
      <div className="activity-feed">
        {events.map((a) => {
          const m = data.members.find((m) => m.user_id === a.actor_id),
            resource =
              data.tasks.find((t) => t.id === a.resource_id) ||
              data.appointments.find((t) => t.id === a.resource_id);
          return (
            <article className="activity-row" key={a.id}>
              <Avatar name={m?.profiles.display_name || 'Circle member'} />
              <div>
                <p>
                  <strong>{m?.profiles.display_name || 'Former member'}</strong>{' '}
                  {(
                    {
                      task_created: 'created a task',
                      task_updated: 'updated a task',
                      task_claimed: 'claimed a task',
                      task_completed: 'completed a task',
                      task_reopened: 'reopened a task',
                      help_requested: 'asked for help',
                      transportation_assigned: 'arranged transportation',
                      appointment_created: 'added an appointment',
                      appointment_updated: 'updated an appointment',
                      coordination_update: 'shared an update',
                      completion_notes_updated: 'updated completion notes',
                      member_invited: 'created an invitation',
                    } as Record<string, string>
                  )[a.action] || a.action.replaceAll('_', ' ')}
                </p>
                {resource && (
                  <button
                    className="text-btn activity-resource"
                    onClick={() => {
                      if ('due_at' in resource) onTask(resource);
                      else onAppointment(resource);
                    }}
                  >
                    {resource.title}
                  </button>
                )}
                {a.detail && <blockquote>{a.detail}</blockquote>}
                <small>
                  {formatDate(a.created_at, {
                    month: 'short',
                    day: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                  })}
                </small>
              </div>
            </article>
          );
        })}
        {!events.length && (
          <Empty title="A fresh start" detail="Your circle’s activity will appear here." />
        )}
      </div>
      {hasMore && (
        <button
          className="btn secondary"
          disabled={historyBusy}
          onClick={async () => {
            const last = events.at(-1);
            if (!last) return;
            setHistoryBusy(true);
            setHistoryError('');
            try {
              const page = await api<{ items: Activity[]; hasMore: boolean }>(
                `circles/${data.circle.id}/activity?before=${encodeURIComponent(last.created_at)}&before_id=${last.id}`,
              );
              setOlder((previous) => [...previous, ...page.items]);
              setHasMore(page.hasMore);
            } catch {
              setHistoryError('Older updates could not be loaded. Try again.');
            } finally {
              setHistoryBusy(false);
            }
          }}
        >
          {historyBusy ? 'Loading…' : 'Load older updates'}
        </button>
      )}
      {historyError && (
        <p className="form-error" role="alert">
          {historyError}
        </p>
      )}
    </section>
  );
}
