'use client';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Car,
  Hand,
  AlertCircle,
  Sparkles,
  Leaf,
} from 'lucide-react';
import { useState } from 'react';
import type { CircleData, Task, Appointment } from '@/types/domain';
import { Avatar, formatDate, type Mutation } from '@/components/ui/primitives';
import { detectGaps, workload, fallbackSummary, active } from '@/features/summaries/rules';
import { TaskList } from '@/components/tasks/task-list';
import { AppointmentList } from '@/components/appointments/appointment-list';
import { api } from '@/lib/api';
export function Dashboard({
  data,
  userId,
  mutate,
  onTask,
  onAppointment,
  onNewTask,
  onNewAppointment,
  onNavigate,
  demo,
  pending = false,
}: {
  data: CircleData;
  userId: string;
  mutate: Mutation;
  onTask: (t: Task) => void;
  onAppointment: (a: Appointment) => void;
  onNewTask: () => void;
  onNewAppointment: () => void;
  onNavigate: (view: string, filter?: string) => void;
  demo: boolean;
  pending?: boolean;
}) {
  const gaps = detectGaps(data.tasks, data.appointments, data.completions);
  const [showAll, setShowAll] = useState(false);
  const ordered = [...gaps].sort(
    (a, b) =>
      [
        'help',
        'transportation',
        'overdue',
        'recurring_missed',
        'unassigned',
        'unacknowledged',
      ].indexOf(a.kind) -
      [
        'help',
        'transportation',
        'overdue',
        'recurring_missed',
        'unassigned',
        'unacknowledged',
      ].indexOf(b.kind),
  );
  const unique = [
    ...new Map([...ordered].reverse().map((g) => [g.resourceId, g])).values(),
  ].reverse();
  const attention = showAll ? unique : unique.slice(0, 3);
  const today = new Date().toLocaleDateString('en-CA');
  const dueToday = data.tasks.filter(
    (t) => active(t) && t.due_at && new Date(t.due_at).toLocaleDateString('en-CA') === today,
  ).length;
  const [summary, setSummary] = useState<ReturnType<typeof fallbackSummary> | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  return (
    <>
      <div className="welcome">
        <div>
          <div className="eyebrow">A LITTLE TEAMWORK. A LOT OF CARE.</div>
          <h1>Today’s care</h1>
          <p>
            Here’s what’s happening with{' '}
            {data.circle.care_recipients?.[0]?.preferred_name || 'your family'}’s care today.
          </p>
        </div>
        <div className="circle-people">
          <div className="avatar-stack">
            {data.members.slice(0, 4).map((m) => (
              <Avatar key={m.user_id} name={m.profiles.display_name} />
            ))}
          </div>
          <span>{data.members.length} people, one circle</span>
        </div>
      </div>
      <section className="care-note">
        <div className="note-icon">
          <Leaf size={24} />
        </div>
        <div>
          <strong>You don’t have to do it all.</strong>
          <p>Every small act of care adds up. Thank you for showing up for each other.</p>
        </div>
        <span className="note-flower" aria-hidden="true">
          ✳
        </span>
      </section>
      <div className="stats-grid">
        <button
          onClick={() =>
            document.getElementById('attention')?.scrollIntoView({ behavior: 'smooth' })
          }
        >
          <span className="stat-icon peach">
            <AlertCircle size={21} />
          </span>
          <span>
            <strong>{new Set(gaps.map((g) => g.resourceId)).size}</strong>
            <small>Need attention</small>
          </span>
          <ArrowUpRight size={16} />
        </button>
        <button onClick={() => onNavigate('tasks', 'today')}>
          <span className="stat-icon lavender">
            <Check size={21} />
          </span>
          <span>
            <strong>{dueToday}</strong>
            <small>Due today</small>
          </span>
          <ArrowUpRight size={16} />
        </button>
        <button onClick={() => onNavigate('tasks', 'unassigned')}>
          <span className="stat-icon sage">
            <Hand size={21} />
          </span>
          <span>
            <strong>{data.tasks.filter((t) => active(t) && !t.assigned_to).length}</strong>
            <small>Ready to claim</small>
          </span>
          <ArrowUpRight size={16} />
        </button>
        <button onClick={() => onNavigate('appointments', 'rides')}>
          <span className="stat-icon cream">
            <Car size={21} />
          </span>
          <span>
            <strong>{gaps.filter((g) => g.kind === 'transportation').length}</strong>
            <small>Rides needed</small>
          </span>
          <ArrowUpRight size={16} />
        </button>
      </div>
      <section id="attention" className="attention-section">
        <div className="section-title">
          <h2>
            A little attention needed{' '}
            <span className="count warm">{new Set(gaps.map((g) => g.resourceId)).size}</span>
          </h2>
          {unique.length > 3 ? (
            <button className="text-btn" onClick={() => setShowAll(!showAll)}>
              {showAll ? 'Show less' : `View all ${unique.length}`}
            </button>
          ) : (
            <span>Let’s close the gaps, together.</span>
          )}
        </div>
        <div className="attention-grid">
          {attention.map((g) => {
            const task = data.tasks.find((t) => t.id === g.resourceId),
              appointment = data.appointments.find((a) => a.id === g.resourceId);
            const transport = g.kind === 'transportation',
              help = task?.help_requested;
            return (
              <article
                className={`attention-card ${transport ? 'purple' : help ? 'pink' : 'orange'}`}
                key={g.id}
              >
                <div className="attention-label">
                  {transport ? (
                    <Car size={15} />
                  ) : help ? (
                    <Hand size={15} />
                  ) : (
                    <AlertCircle size={15} />
                  )}
                  <span>
                    {transport
                      ? 'RIDE NEEDED'
                      : help
                        ? 'A HAND WOULD HELP'
                        : g.kind.replaceAll('_', ' ').toUpperCase()}
                  </span>
                  <span className="tiny-dot" />
                </div>
                <h3>{g.title}</h3>
                <p>
                  {transport && appointment
                    ? formatDate(appointment.starts_at, {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })
                    : g.detail}
                </p>
                <button
                  disabled={pending}
                  onClick={() =>
                    transport
                      ? void mutate(`appointments/${g.resourceId}/transportation`, 'POST', {})
                      : task && !task.assigned_to
                        ? void mutate(`tasks/${task.id}/claim`, 'POST', {})
                        : task
                          ? onTask(task)
                          : appointment && onAppointment(appointment)
                  }
                >
                  {transport
                    ? 'I can drive'
                    : task && !task.assigned_to
                      ? 'Claim this task'
                      : 'View responsibility'}
                  <ArrowRight size={15} />
                </button>
              </article>
            );
          })}
          {!attention.length && (
            <div className="all-clear">
              <Check size={22} />
              <div>
                <h3>All caught up</h3>
                <p>No responsibility gaps right now. Take a moment for yourself.</p>
              </div>
            </div>
          )}
        </div>
      </section>
      <div className="dashboard-columns">
        <div className="main-column">
          <TaskList
            data={data}
            userId={userId}
            mutate={mutate}
            onEdit={onTask}
            onNew={onNewTask}
            compact
            filter="mine"
            pending={pending}
          />
          <div className="lower-grid">
            <section className="panel completed-panel">
              <div className="panel-heading">
                <h2>Recently completed</h2>
                <span className="completed-icon">
                  <Check size={16} />
                </span>
              </div>
              {data.completions
                .slice(-3)
                .reverse()
                .map((c, i) => {
                  const t = data.tasks.find((t) => t.id === c.task_id),
                    m = data.members.find((m) => m.user_id === c.completed_by);
                  return (
                    <div className="completion-row" key={i}>
                      <span className="small-check">
                        <Check size={12} />
                      </span>
                      <div>
                        <strong>{t?.title || 'Completed responsibility'}</strong>
                        <p>
                          {m?.profiles.display_name.split(' ')[0] || 'Circle member'} ·{' '}
                          {formatDate(c.completed_at)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              {!data.completions.length && (
                <p className="subtle padded">The small wins will show up here.</p>
              )}
            </section>
            <section className="summary-panel">
              <Sparkles size={21} />
              <h2>Your circle, at a glance</h2>
              <p>A quick recap of what’s done and what’s next.</p>
              <button
                className="text-btn"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    setSummary(
                      demo
                        ? fallbackSummary(data.tasks, data.appointments, data.completions)
                        : await api(`circles/${data.circle.id}/summary`, 'POST', {
                            time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                          }),
                    );
                  } catch (e) {
                    setError(e instanceof Error ? e.message : 'Summary unavailable.');
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {busy ? 'Preparing…' : 'Create daily summary'}
                <ArrowRight size={15} />
              </button>
              {summary && (
                <div className="summary-result">
                  <strong>Facts</strong>
                  <p>{summary.facts}</p>
                  <strong>Suggestion</strong>
                  <p>{summary.suggestions}</p>
                  <small>
                    {summary.source === 'deterministic'
                      ? 'Deterministic summary'
                      : 'AI-assisted suggestion'}{' '}
                    · No records changed
                  </small>
                </div>
              )}
              {error && <p role="alert">{error}</p>}
            </section>
          </div>
        </div>
        <aside className="right-column">
          <AppointmentList
            data={data}
            mutate={mutate}
            onEdit={onAppointment}
            onNew={onNewAppointment}
            compact
            pending={pending}
          />
          <Workload data={data} />
        </aside>
      </div>
    </>
  );
}
export function Workload({ data }: { data: CircleData }) {
  const w = workload(data.tasks, data.appointments, data.members, data.completions);
  return (
    <section className="panel workload-panel">
      <div className="panel-heading">
        <div>
          <h2>Sharing the care</h2>
          <p>This week · Mon–Sun (your time zone)</p>
        </div>
        <span className="badge soft">Weekly</span>
      </div>
      <div className="workload-legend">
        <span>
          <i className="legend-assigned" /> Assigned
        </span>
        <span>
          <i className="legend-completed" /> Completed
        </span>
      </div>
      {w.members.map((m) => (
        <div className="workload-person" key={m.id}>
          <div className="workload-name">
            <Avatar name={m.name} size="small" />
            <span>{m.name.split(' ')[0]}</span>
            <small>
              {m.assigned} assigned · {m.completed} done
            </small>
          </div>
          <div
            className="workload-track"
            role="img"
            aria-label={`${m.name}: ${m.assigned} assigned, ${m.completed} completed, ${m.overdue} overdue, ${m.appointments} appointments`}
          >
            <span style={{ width: `${Math.min(100, m.assigned * 13)}%` }} />
            <i style={{ width: `${Math.min(100, m.completed * 13)}%` }} />
          </div>
          <p className="workload-details">
            {m.overdue} overdue · {m.appointments} appointment responsibilities
          </p>
        </div>
      ))}
      <div className="unassigned-note">
        {w.unassigned} {w.unassigned === 1 ? 'task is' : 'tasks are'} still waiting for an owner
      </div>
      <p className="workload-disclaimer">
        Every contribution matters. Task counts do not measure the full emotional or physical burden
        of caregiving.
      </p>
    </section>
  );
}
