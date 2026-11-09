'use client';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Car,
  Hand,
  AlertCircle,
  CalendarDays,
  FileText,
  Plus,
} from 'lucide-react';
import { useState } from 'react';
import type { CircleData, Task, Appointment } from '@/types/domain';
import { Avatar, formatDate, type Mutation } from '@/components/ui/primitives';
import { detectGaps, workload, fallbackSummary, active } from '@/features/summaries/rules';
import { calendarEvents, dayKey } from '@/features/circles/calendar';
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
  const now = new Date(),
    today = dayKey(now);
  const gaps = detectGaps(data.tasks, data.appointments, data.completions);
  const [showAll, setShowAll] = useState(false);
  const priority = [
    'help',
    'transportation',
    'overdue',
    'recurring_missed',
    'unassigned',
    'unacknowledged',
  ];
  const ordered = [...gaps].sort((a, b) => priority.indexOf(a.kind) - priority.indexOf(b.kind));
  const byResource = new Map<string, (typeof gaps)[number]>();
  for (const gap of ordered)
    if (!byResource.has(gap.resourceId)) byResource.set(gap.resourceId, gap);
  const unique = [...byResource.values()];
  const attention = showAll ? unique : unique.slice(0, 2);
  const dueToday = data.tasks.filter(
    (t) => active(t) && t.due_at && dayKey(t.due_at) === today,
  ).length;
  const events = calendarEvents(data);
  const agenda = events.filter((e) => e.kind !== 'completed' && dayKey(e.at) === today);
  const monday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - ((now.getDay() + 6) % 7),
    12,
  );
  const week = Array.from(
    { length: 7 },
    (_, i) => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i, 12),
  );
  const completed = data.completions
    .filter((c) => !c.undone_at)
    .slice()
    .sort((a, b) => b.completed_at.localeCompare(a.completed_at))
    .slice(0, 3);
  const [summary, setSummary] = useState<ReturnType<typeof fallbackSummary> | null>(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  return (
    <div className="care-planner">
      <div className="welcome planner-welcome">
        <div className="day-stamp" aria-hidden="true">
          <span>{now.toLocaleDateString('en-US', { month: 'short' })}</span>
          <strong>{now.getDate()}</strong>
        </div>
        <div className="planner-intro">
          <div className="eyebrow">
            {now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </div>
          <h1>Today’s care</h1>
          <p>
            A shared plan for {data.circle.care_recipients?.[0]?.preferred_name || 'your family'}.
          </p>
        </div>
        <button
          className="btn secondary planner-calendar-link"
          onClick={() => onNavigate('calendar')}
        >
          <CalendarDays size={18} /> Open calendar
        </button>
      </div>

      <nav className="day-signals" aria-label="Care priorities">
        <button
          onClick={() =>
            document.getElementById('attention')?.scrollIntoView({ behavior: 'smooth' })
          }
        >
          <strong>{unique.length}</strong>
          <span>Need attention</span>
          <ArrowUpRight size={16} />
        </button>
        <button onClick={() => onNavigate('tasks', 'today')}>
          <strong>{dueToday}</strong>
          <span>Due today</span>
          <ArrowUpRight size={16} />
        </button>
        <button onClick={() => onNavigate('tasks', 'unassigned')}>
          <strong>{data.tasks.filter((t) => active(t) && !t.assigned_to).length}</strong>
          <span>Ready to claim</span>
          <ArrowUpRight size={16} />
        </button>
        <button onClick={() => onNavigate('appointments', 'rides')}>
          <strong>{gaps.filter((g) => g.kind === 'transportation').length}</strong>
          <span>Rides needed</span>
          <ArrowUpRight size={16} />
        </button>
      </nav>

      <div className="planner-layout">
        <div className="planner-main">
          <section id="attention" className="needs-panel panel">
            <div className="panel-heading">
              <div>
                <span className="section-kicker">LET’S CLOSE THE GAPS</span>
                <h2>
                  Needs a hand <span className="count warm">{unique.length}</span>
                </h2>
              </div>
              <Hand size={20} />
            </div>
            <div className="needs-list">
              {attention.map((gap) => {
                const task = data.tasks.find((t) => t.id === gap.resourceId),
                  appointment = data.appointments.find((a) => a.id === gap.resourceId);
                const transport = gap.kind === 'transportation';
                return (
                  <article className="need-row" key={gap.id}>
                    <div className="need-label">
                      {transport ? <Car size={15} /> : <AlertCircle size={15} />}
                      <span>
                        {transport
                          ? 'Ride needed'
                          : task?.help_requested
                            ? 'Help requested'
                            : gap.kind.replaceAll('_', ' ')}
                      </span>
                    </div>
                    <h3>{gap.title}</h3>
                    <p>
                      {transport && appointment
                        ? formatDate(appointment.starts_at, {
                            weekday: 'short',
                            month: 'short',
                            day: 'numeric',
                            hour: 'numeric',
                            minute: '2-digit',
                          })
                        : gap.detail}
                    </p>
                    <button
                      className="text-btn"
                      disabled={pending}
                      onClick={() =>
                        transport
                          ? void mutate(`appointments/${gap.resourceId}/transportation`, 'POST', {})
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
            </div>
            {!attention.length && (
              <div className="all-clear">
                <Check size={22} />
                <div>
                  <h3>All caught up</h3>
                  <p>No responsibility gaps right now.</p>
                </div>
              </div>
            )}
            {unique.length > 2 && (
              <button className="planner-list-link" onClick={() => setShowAll(!showAll)}>
                {showAll ? 'Show less' : `View all ${unique.length}`}
                <ArrowRight size={16} />
              </button>
            )}
          </section>
          <section className="panel day-agenda" aria-label="Today's shared schedule">
            <div className="panel-heading">
              <div>
                <span className="section-kicker">THE DAY AHEAD</span>
                <h2>On the schedule</h2>
              </div>
              <span className="agenda-total">
                {agenda.length} {agenda.length === 1 ? 'item' : 'items'}
              </span>
            </div>
            {agenda.map((event) => {
              const task = data.tasks.find((t) => t.id === event.resourceId);
              const appointment = data.appointments.find((a) => a.id === event.resourceId);
              const member = data.members.find((m) => m.user_id === event.memberId);
              return (
                <div className="agenda-row" key={event.id}>
                  <time dateTime={event.at}>
                    {formatDate(event.at, { hour: 'numeric', minute: '2-digit' })}
                  </time>
                  <span className={`agenda-marker ${event.kind}`} aria-hidden="true" />
                  <div className="agenda-description">
                    <span className="agenda-kind">
                      {event.kind === 'appointment' ? 'Appointment' : 'Responsibility'}
                    </span>
                    <button
                      className="title-button"
                      onClick={() =>
                        event.kind === 'appointment'
                          ? appointment && onAppointment(appointment)
                          : task && onTask(task)
                      }
                    >
                      {event.title}
                    </button>
                    <span className="agenda-person">
                      {member?.profiles.display_name || 'No one assigned yet'}
                    </span>
                  </div>
                  {member && <Avatar name={member.profiles.display_name} size="small" />}
                </div>
              );
            })}
            {!agenda.length && (
              <div className="agenda-empty">
                <CalendarDays size={24} />
                <h3>Nothing scheduled today</h3>
                <p>Use this space to plan a visit or a small act of help.</p>
                <button className="text-btn" onClick={onNewTask}>
                  <Plus size={16} /> Add a task
                </button>
              </div>
            )}
            <button className="planner-list-link" onClick={() => onNavigate('calendar')}>
              See the full calendar <ArrowRight size={17} />
            </button>
          </section>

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

          <section className="panel completed-panel">
            <div className="panel-heading">
              <div>
                <span className="section-kicker">THE SMALL WINS</span>
                <h2>Recently completed</h2>
              </div>
              <Check size={19} />
            </div>
            {completed.map((c) => {
              const task = data.tasks.find((t) => t.id === c.task_id);
              const member = data.members.find((m) => m.user_id === c.completed_by);
              return (
                <button
                  className="completion-row"
                  key={c.id || c.completed_at}
                  disabled={!task}
                  onClick={() => task && onTask(task)}
                  aria-label={`Open completed task ${task?.title || 'Completed responsibility'}`}
                >
                  <span className="small-check">
                    <Check size={14} />
                  </span>
                  <span>
                    <strong>{task?.title || 'Completed responsibility'}</strong>
                    <small>
                      {member?.profiles.display_name || 'Circle member'} ·{' '}
                      {formatDate(c.completed_at)}
                    </small>
                  </span>
                  <ArrowUpRight size={16} />
                </button>
              );
            })}
            {!completed.length && (
              <p className="subtle padded">Completed responsibilities will appear here.</p>
            )}
          </section>

          <details className="daily-brief">
            <summary>
              <FileText size={19} />
              <span>
                <strong>Your daily brief</strong>
                <small>A recap of what’s done and what needs a hand.</small>
              </span>
              <Plus size={18} />
            </summary>
            <div className="daily-brief-content">
              <button
                className="btn secondary"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setError('');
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
                {busy ? 'Preparing…' : 'Create daily summary'} <ArrowRight size={16} />
              </button>
              {summary && (
                <div className="summary-result">
                  <strong>What’s happening</strong>
                  <p>{summary.facts}</p>
                  <strong>A suggestion</strong>
                  <p>{summary.suggestions}</p>
                  <small>No responsibilities have been changed.</small>
                </div>
              )}
              {error && <p role="alert">{error}</p>}
            </div>
          </details>
        </div>

        <aside className="planner-rail" aria-label="Circle coordination">
          <section className="week-overview panel" aria-label="This week at a glance">
            <div className="panel-heading">
              <div>
                <span className="section-kicker">YOUR WEEK</span>
                <h2>{now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h2>
              </div>
              <CalendarDays size={18} />
            </div>
            <div className="week-days">
              {week.map((day) => (
                <button
                  key={dayKey(day)}
                  className={dayKey(day) === today ? 'is-today' : ''}
                  aria-current={dayKey(day) === today ? 'date' : undefined}
                  aria-label={`Open calendar for ${day.toLocaleDateString('en-US', { dateStyle: 'full' })}`}
                  onClick={() => onNavigate('calendar', dayKey(day))}
                >
                  <span>{day.toLocaleDateString('en-US', { weekday: 'short' })}</span>
                  <strong>{day.getDate()}</strong>
                  <i
                    className={events.some((e) => dayKey(e.at) === dayKey(day)) ? 'has-events' : ''}
                  />
                </button>
              ))}
            </div>
          </section>

          <AppointmentList
            data={data}
            mutate={mutate}
            onEdit={onAppointment}
            onNew={onNewAppointment}
            compact
            pending={pending}
          />
          <Workload data={data} onView={() => onNavigate('members')} />
        </aside>
      </div>
    </div>
  );
}

export function Workload({ data, onView }: { data: CircleData; onView?: () => void }) {
  const counts = workload(data.tasks, data.appointments, data.members, data.completions);
  return (
    <section className="panel workload-panel">
      <div className="panel-heading">
        <div>
          <span className="section-kicker">SHARING THE CARE</span>
          <h2>People in your circle</h2>
          <p>This week · Mon–Sun (your time zone)</p>
        </div>
      </div>
      <div className="people-ledger">
        {counts.members.map((member) => (
          <div className="person-ledger-row" key={member.id}>
            <Avatar name={member.name} />
            <div>
              <strong>{member.name}</strong>
              <span>
                {member.assigned} assigned · {member.completed} done
              </span>
              <small>
                {member.overdue} overdue · {member.appointments} visits
              </small>
            </div>
          </div>
        ))}
      </div>
      <p className="workload-disclaimer">
        Task counts are a partial view. Every contribution matters.
      </p>
      {onView && (
        <button className="planner-list-link" onClick={onView}>
          See everyone <ArrowRight size={16} />
        </button>
      )}
    </section>
  );
}
