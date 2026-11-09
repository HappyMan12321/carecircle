'use client';
import { useState } from 'react';
import { Check, Clock, Hand, MoreHorizontal, Plus, Search } from 'lucide-react';
import type { CircleData, Task } from '@/types/domain';
import { Avatar, Empty, formatDate, statusLabel, type Mutation } from '@/components/ui/primitives';
import { canEditTask } from '@/features/auth/permissions';
import { overdue } from '@/features/summaries/rules';
import { matchesTaskFilter, dueToday, type TaskFilter } from '@/features/circles/filters';
export function TaskList({
  data,
  userId,
  mutate,
  onEdit,
  onNew,
  compact = false,
  filter = 'active',
  onFilter,
  pending = false,
}: {
  data: CircleData;
  userId: string;
  mutate: Mutation;
  onEdit: (t: Task) => void;
  onNew: () => void;
  compact?: boolean;
  filter?: TaskFilter;
  onFilter?: (filter: TaskFilter) => void;
  pending?: boolean;
}) {
  const [query, setQuery] = useState(''),
    [sort, setSort] = useState('due');
  const tasks = data.tasks
    .filter(
      (t) =>
        (!compact || dueToday(t)) &&
        matchesTaskFilter(t, filter, userId) &&
        t.title.toLowerCase().includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      sort === 'title'
        ? a.title.localeCompare(b.title)
        : (a.due_at || '9999').localeCompare(b.due_at || '9999'),
    )
    .slice(0, compact ? 5 : undefined);
  return (
    <section className="panel task-panel" aria-busy={pending}>
      <div className={`panel-heading ${compact ? '' : 'task-list-heading'}`}>
        <div>
          <h2>
            {compact ? 'My tasks today' : 'Circle tasks'}
            <span className="count">{tasks.length}</span>
          </h2>
          {compact && <p>A little teamwork goes a long way.</p>}
        </div>
        <button className={`text-btn ${compact ? '' : 'task-panel-add'}`} onClick={onNew}>
          <Plus size={16} /> {compact ? 'Add task' : 'New task'}
        </button>
      </div>
      {!compact && (
        <nav className="task-view-tabs" aria-label="Task views">
          {(
            [
              { value: 'active', label: 'Active' },
              { value: 'mine', label: 'Mine' },
              { value: 'unassigned', label: 'Unassigned' },
              { value: 'completed', label: 'Completed' },
            ] as const
          ).map((view) => (
            <button
              key={view.value}
              type="button"
              aria-pressed={filter === view.value}
              onClick={() => onFilter?.(view.value)}
            >
              {view.label}
            </button>
          ))}
        </nav>
      )}
      {!compact && (
        <div className="filters">
          <label className="search-field">
            <Search size={16} />
            <input
              aria-label="Search tasks"
              placeholder="Find a task…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <select
            aria-label="Filter tasks"
            value={filter}
            onChange={(e) => onFilter?.(e.target.value as TaskFilter)}
          >
            <option value="active">Active tasks</option>
            <option value="all">All tasks</option>
            <option value="mine">Assigned to me</option>
            <option value="today">Due today</option>
            <option value="overdue">Overdue</option>
            <option value="unassigned">Unassigned</option>
            <option value="needs_help">Needs help</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <select aria-label="Sort tasks" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="due">Due date</option>
            <option value="title">Title</option>
          </select>
        </div>
      )}
      <div className="task-table">
        <div className="task-table-head">
          <span>RESPONSIBILITY</span>
          <span>ASSIGNED TO</span>
          <span>DUE</span>
          <span>STATUS</span>
          <span />
        </div>
        {tasks.map((t) => {
          const member = data.members.find((m) => m.user_id === t.assigned_to);
          const editable = canEditTask(data.role, userId, t);
          return (
            <div className={`task-row ${t.status === 'completed' ? 'done' : ''}`} key={t.id}>
              <div className="task-title-cell">
                <button
                  className={`task-check ${t.status === 'completed' ? 'checked' : ''}`}
                  aria-label={`${t.status === 'completed' ? 'Reopen' : 'Complete'} ${t.title}`}
                  disabled={pending || !editable || t.status === 'cancelled'}
                  onClick={() =>
                    void mutate(`tasks/${t.id}`, 'PATCH', {
                      status: t.status === 'completed' ? 'open' : 'completed',
                    }).then(() => {
                      if (t.status !== 'completed') onEdit(t);
                    })
                  }
                >
                  {t.status === 'completed' && <Check size={14} />}
                </button>
                <div>
                  <button className="title-button" onClick={() => onEdit(t)}>
                    {t.title}
                    {t.priority === 'high' && (
                      <span className="priority-label"> · High priority</span>
                    )}
                  </button>
                  <span className="task-category">
                    {t.category}
                    {t.recurrence !== 'none' && ` · Repeats ${t.recurrence}`}
                  </span>
                </div>
              </div>
              <div className="assignee">
                {member ? (
                  <>
                    <Avatar name={member.profiles.display_name} size="small" />
                    <span>{member.profiles.display_name.split(' ')[0]}</span>
                  </>
                ) : (
                  <button
                    className="claim-button"
                    disabled={pending}
                    onClick={() => void mutate(`tasks/${t.id}/claim`, 'POST', {})}
                  >
                    + Claim task
                  </button>
                )}
              </div>
              <span className={`due-date ${overdue(t) ? 'overdue' : ''}`}>
                <Clock size={13} />
                {formatDate(t.due_at, {
                  month: 'short',
                  day: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              </span>
              <span className={`badge ${t.status}`}>
                {t.status === 'needs_help' && <Hand size={11} />} {statusLabel(t.status)}
              </span>
              <button
                className="icon-btn"
                aria-label={`Details for ${t.title}`}
                onClick={() => onEdit(t)}
              >
                <MoreHorizontal size={18} />
              </button>
            </div>
          );
        })}
      </div>
      {!tasks.length && (
        <Empty
          title="A little breathing room"
          detail="No tasks match this view. Add a task or try another filter."
        />
      )}
    </section>
  );
}
