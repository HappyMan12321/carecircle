'use client';
import { useState } from 'react';
import { Shield, LogOut } from 'lucide-react';
import { InvitationsPanel } from './invitations-panel';
import type { CircleData, Task } from '@/types/domain';
import { Avatar, Modal, formatDate, type Mutation } from '@/components/ui/primitives';
export function Members({
  data,
  userId,
  demo,
  mutate,
  onTask,
}: {
  data: CircleData;
  userId: string;
  demo: boolean;
  mutate: Mutation;
  onTask: (task: Task) => void;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [profileTab, setProfileTab] = useState<'todo' | 'done'>('todo');
  const person = data.members.find((m) => m.user_id === selected);
  const todo = data.tasks.filter(
    (t) => t.assigned_to === selected && !['completed', 'cancelled'].includes(t.status),
  );
  const done = data.completions
    .filter((c) => c.completed_by === selected && !c.undone_at)
    .sort((a, b) => b.completed_at.localeCompare(a.completed_at));
  return (
    <div className="members-layout">
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Your people</h2>
            <p>Care is better when it’s shared.</p>
          </div>
          <span className="count">{data.members.length}</span>
        </div>
        {data.members.map((m) => (
          <div className="member-row" key={m.user_id}>
            <Avatar name={m.profiles.display_name} size="large" />
            <div>
              <h3>
                {m.profiles.display_name}
                {m.user_id === userId && <small> (you)</small>}
              </h3>
              <p>
                {m.role === 'owner' ? (
                  <>
                    <Shield size={12} /> Circle owner
                  </>
                ) : (
                  'Circle member'
                )}
              </p>
            </div>
            <button
              className="btn secondary member-profile-button"
              onClick={() => {
                setSelected(m.user_id);
                setProfileTab('todo');
              }}
            >
              View tasks
              <span className="count">
                {
                  data.tasks.filter(
                    (t) =>
                      t.assigned_to === m.user_id && !['completed', 'cancelled'].includes(t.status),
                  ).length
                }
              </span>
            </button>
            {(m.user_id === userId || data.role === 'owner') && (
              <details className="member-actions">
                <summary>Manage member</summary>
                <button
                  disabled={
                    m.user_id === userId &&
                    m.role === 'owner' &&
                    data.members.filter((member) => member.role === 'owner').length === 1
                  }
                  className="text-btn danger"
                  onClick={() => {
                    if (
                      confirm(
                        m.user_id === userId
                          ? 'Leave this circle? The only owner cannot leave.'
                          : 'Remove this member? Their open responsibilities will become unassigned.',
                      )
                    )
                      void mutate(`members/${m.user_id}`, 'DELETE')
                        .then(() => {
                          if (!demo) window.location.assign('/dashboard');
                        })
                        .catch(() => {});
                  }}
                >
                  <LogOut size={14} />
                  {m.user_id === userId ? 'Leave' : 'Remove'}
                </button>
                {m.user_id === userId &&
                  m.role === 'owner' &&
                  data.members.filter((member) => member.role === 'owner').length === 1 && (
                    <small>The only owner cannot leave.</small>
                  )}
              </details>
            )}
          </div>
        ))}
      </section>
      {person && (
        <Modal title={person.profiles.display_name} onClose={() => setSelected(null)}>
          <div className="member-profile-header">
            <Avatar name={person.profiles.display_name} size="large" />
            <div>
              <p>{person.role === 'owner' ? 'Circle owner' : 'Circle member'}</p>
              <p>
                {todo.length} to do · {done.length} completed
              </p>
            </div>
          </div>
          <div className="profile-tabs" aria-label="Member task views">
            <button
              className={`btn ${profileTab === 'todo' ? 'primary' : 'secondary'}`}
              aria-pressed={profileTab === 'todo'}
              onClick={() => setProfileTab('todo')}
            >
              To do ({todo.length})
            </button>
            <button
              className={`btn ${profileTab === 'done' ? 'primary' : 'secondary'}`}
              aria-pressed={profileTab === 'done'}
              onClick={() => setProfileTab('done')}
            >
              Done ({done.length})
            </button>
          </div>
          <p className="muted">
            {profileTab === 'todo'
              ? 'Current tasks assigned to this member.'
              : 'Tasks this member completed, including recurring occurrences.'}
          </p>
          <div className="profile-task-list">
            {profileTab === 'todo' ? (
              todo.length ? (
                todo.map((t) => (
                  <button
                    className="profile-task"
                    key={t.id}
                    onClick={() => {
                      setSelected(null);
                      onTask(t);
                    }}
                  >
                    <strong>{t.title}</strong>
                    <span>
                      {formatDate(t.due_at)} · {t.status.replaceAll('_', ' ')}
                    </span>
                  </button>
                ))
              ) : (
                <p>No tasks to do right now.</p>
              )
            ) : done.length ? (
              done.map((c) => {
                const task = data.tasks.find((t) => t.id === c.task_id);
                return (
                  task && (
                    <button
                      className="profile-task"
                      key={c.id || c.completed_at}
                      onClick={() => {
                        setSelected(null);
                        onTask(task);
                      }}
                    >
                      <strong>{task.title}</strong>
                      <span>
                        Completed{' '}
                        {formatDate(c.completed_at, { dateStyle: 'medium', timeStyle: 'short' })}
                      </span>
                      {c.notes && <span>{c.notes}</span>}
                    </button>
                  )
                );
              })
            ) : (
              <p>No completed tasks yet.</p>
            )}
          </div>
        </Modal>
      )}
      {data.role === 'owner' && <InvitationsPanel circleId={data.circle.id} demo={demo} />}
    </div>
  );
}
