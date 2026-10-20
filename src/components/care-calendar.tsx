'use client';
import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, CheckCircle2, Clock, CalendarDays } from 'lucide-react';
import { calendarDate, calendarEvents, dayKey, monthDays } from '@/features/circles/calendar';
import { Avatar, Empty } from '@/components/ui/primitives';
import type { CircleData, Task, Appointment } from '@/types/domain';
const kinds = {
  completed: { label: 'Completed', icon: CheckCircle2 },
  due: { label: 'To do', icon: Clock },
  appointment: { label: 'Scheduled', icon: CalendarDays },
};
export function CareCalendar({
  data,
  date,
  onDate,
  onTask,
  onAppointment,
}: {
  data: CircleData;
  date?: string;
  onDate: (date: string) => void;
  onTask: (task: Task) => void;
  onAppointment: (appointment: Appointment) => void;
}) {
  const selected = calendarDate(date),
    selectedKey = dayKey(selected),
    today = dayKey(new Date());
  const [filter, setFilter] = useState('all');
  const events = useMemo(() => calendarEvents(data), [data]);
  const days = monthDays(selected);
  const byDay = useMemo(() => {
    const grouped = new Map<string, typeof events>();
    for (const event of events) {
      if (filter !== 'all' && event.kind !== filter) continue;
      const key = dayKey(event.at),
        items = grouped.get(key) || [];
      items.push(event);
      grouped.set(key, items);
    }
    return grouped;
  }, [events, filter]);
  const forDay = (key: string) => byDay.get(key) || [];
  const selectedEvents = forDay(selectedKey);
  const undated = data.tasks.filter(
    (t) => !t.due_at && !['completed', 'cancelled'].includes(t.status),
  );
  const heading = selected.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  return (
    <div className="calendar-layout">
      <div className="calendar-view-controls">
        <label>
          Choose a day
          <input
            type="date"
            aria-label="Choose a day"
            value={selectedKey}
            onChange={(e) => {
              if (e.target.value) onDate(e.target.value);
            }}
          />
        </label>
        <button className="btn secondary" onClick={() => onDate(today)}>
          Go to today
        </button>
      </div>
      <section className="panel calendar-panel" aria-label="Care circle calendar">
        <div className="calendar-toolbar">
          <h2 aria-live="polite">{heading}</h2>
          <div className="calendar-month-actions">
            <button
              className="icon-btn"
              aria-label="Previous month"
              onClick={() =>
                onDate(dayKey(new Date(selected.getFullYear(), selected.getMonth() - 1, 1, 12)))
              }
            >
              <ChevronLeft size={20} />
            </button>
            <button className="btn secondary" onClick={() => onDate(today)}>
              Today
            </button>
            <button
              className="icon-btn"
              aria-label="Next month"
              onClick={() =>
                onDate(dayKey(new Date(selected.getFullYear(), selected.getMonth() + 1, 1, 12)))
              }
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>
        <label className="calendar-filter">
          Show
          <select
            aria-label="Calendar event filter"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">All events</option>
            <option value="due">Tasks to do</option>
            <option value="completed">Completed tasks</option>
            <option value="appointment">Scheduled appointments</option>
          </select>
        </label>
        <div className="calendar-weekdays" aria-hidden="true">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
        <div className="calendar-days" role="group" aria-label={`${heading} days`}>
          {days.map((day) => {
            const key = dayKey(day),
              items = forDay(key);
            const description = day.toLocaleDateString('en-US', { dateStyle: 'full' });
            return (
              <button
                key={key}
                className={`calendar-day ${day.getMonth() !== selected.getMonth() ? 'outside-month' : ''} ${key === today ? 'today' : ''}`}
                aria-label={`${description}, ${items.length} ${items.length === 1 ? 'event' : 'events'}`}
                aria-pressed={key === selectedKey}
                aria-current={key === today ? 'date' : undefined}
                onClick={() => onDate(key)}
              >
                <span>{day.getDate()}</span>
                {items.length > 1 && (
                  <small className="calendar-day-count" aria-hidden="true">
                    {items.length}
                  </small>
                )}
                <span className="calendar-markers" aria-hidden="true">
                  {Object.keys(kinds)
                    .filter((kind) => items.some((e) => e.kind === kind))
                    .map((kind) => (
                      <i key={kind} className={kind} />
                    ))}
                </span>
              </button>
            );
          })}
        </div>
        <div className="calendar-legend">
          {Object.entries(kinds).map(([key, kind]) => (
            <span key={key}>
              <i className={key} />
              {kind.label}
            </span>
          ))}
        </div>
        <p className="calendar-timezone">
          Dates and times follow your device’s time zone. Appointments appear on their scheduled
          date; completed tasks appear on the day they were finished. Repeating tasks show only
          their next due occurrence; future repeats are not shown. An empty day does not rule out
          future repeating tasks.
        </p>
      </section>
      <section className="panel calendar-agenda" aria-label="Selected day events">
        <div className="panel-heading">
          <div>
            <h2>
              {selected.toLocaleDateString('en-US', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              })}
            </h2>
            <p>
              {selectedEvents.length} {selectedEvents.length === 1 ? 'event' : 'events'} · Select an
              event to open its details.
            </p>
          </div>
        </div>
        {!selectedEvents.length ? (
          <Empty
            title="A little breathing room"
            detail="No events match this day and filter. Select another day or show all events."
          />
        ) : (
          <ul className="calendar-event-list">
            {selectedEvents.map((event) => {
              const kind = kinds[event.kind],
                person = data.members.find((m) => m.user_id === event.memberId);
              return (
                <li key={event.id}>
                  <button
                    className={`calendar-event ${event.kind}`}
                    onClick={() => {
                      if (event.kind === 'appointment') {
                        const a = data.appointments.find((a) => a.id === event.resourceId);
                        if (a) onAppointment(a);
                      } else {
                        const t = data.tasks.find((t) => t.id === event.resourceId);
                        if (t) onTask(t);
                      }
                    }}
                  >
                    <span className="calendar-event-kind">
                      <kind.icon size={16} />
                      {kind.label}
                      <time dateTime={event.at}>
                        {new Date(event.at).toLocaleTimeString('en-US', {
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </time>
                    </span>
                    <strong>{event.title}</strong>
                    <span className="calendar-event-person">
                      {person && <Avatar name={person.profiles.display_name} size="small" />}
                      {person?.profiles.display_name ||
                        (event.memberId ? 'Former member' : 'Unassigned')}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {!!undated.length && (
          <details className="calendar-undated">
            <summary>Tasks without a date ({undated.length})</summary>
            <p>Set a due date in task details to place these on the calendar.</p>
            {undated.map((t) => (
              <button className="profile-task" key={t.id} onClick={() => onTask(t)}>
                {t.title}
              </button>
            ))}
          </details>
        )}
      </section>
    </div>
  );
}
