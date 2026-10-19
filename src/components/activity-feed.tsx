'use client';
import { useState } from 'react';
import { MessageCircle, Check, Plus } from 'lucide-react';
import type { CircleData } from '@/types/domain';
import { Avatar, formatDate, type Mutation, Empty } from '@/components/ui/primitives';
export function ActivityFeed({ data, mutate }: { data: CircleData; mutate: Mutation }) {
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
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            await mutate('activity', 'POST', { message });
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
          <input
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
      <div className="activity-feed">
        {data.activity.map((a) => {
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
                  {a.action.replaceAll('_', ' ')}
                </p>
                {resource && <span>{resource.title}</span>}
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
              <Check size={14} />
            </article>
          );
        })}
        {!data.activity.length && (
          <Empty title="A fresh start" detail="Your circle’s activity will appear here." />
        )}
      </div>
    </section>
  );
}
