'use client';
import { Car, MapPin, Plus, ArrowUpRight, Check, CalendarDays } from 'lucide-react';
import type { Appointment, CircleData } from '@/types/domain';
import { Avatar, Empty, formatDate, type Mutation } from '@/components/ui/primitives';
export function AppointmentList({
  data,
  mutate,
  onEdit,
  onNew,
  compact = false,
}: {
  data: CircleData;
  mutate: Mutation;
  onEdit: (a: Appointment) => void;
  onNew: () => void;
  compact?: boolean;
}) {
  const appointments = data.appointments
    .filter((a) => !compact || new Date(a.starts_at) >= new Date())
    .slice(0, compact ? 2 : undefined);
  return (
    <section className="panel appointments-panel">
      <div className="panel-heading">
        <div>
          <h2>Upcoming appointments</h2>
          <p>A plan for getting there, together.</p>
        </div>
        {data.role === 'owner' && (
          <button className="text-btn" onClick={onNew}>
            <Plus size={16} />
            <span>{compact ? 'Add' : 'Add appointment'}</span>
          </button>
        )}
      </div>
      <div className="appointment-items">
        {appointments.map((a) => {
          const date = new Date(a.starts_at),
            person = data.members.find((m) => m.user_id === a.responsible_member),
            ride = data.members.find((m) => m.user_id === a.transportation_provider);
          return (
            <article className="appointment-item" key={a.id}>
              <div className="appointment-main">
                <div className="date-tile">
                  <span>{date.toLocaleString('en-US', { month: 'short' })}</span>
                  <strong>{date.getDate()}</strong>
                </div>
                <div className="appointment-info">
                  <button className="title-button" onClick={() => onEdit(a)}>
                    {a.title}
                    <ArrowUpRight size={14} />
                  </button>
                  <p>
                    {formatDate(a.starts_at, {
                      weekday: 'short',
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
                  </p>
                  {a.location && (
                    <p className="location">
                      <MapPin size={12} />
                      {a.location}
                    </p>
                  )}
                </div>
              </div>
              <div className="appointment-bottom">
                <span className="assignee">
                  {person ? (
                    <>
                      <Avatar name={person.profiles.display_name} size="small" />
                      {person.profiles.display_name.split(' ')[0]}
                    </>
                  ) : (
                    <>
                      <CalendarDays size={14} /> No lead assigned
                    </>
                  )}
                </span>
                {a.transportation_status === 'needed_unassigned' ? (
                  <button
                    className="ride-needed"
                    onClick={() => void mutate(`appointments/${a.id}/transportation`, 'POST', {})}
                  >
                    <Car size={14} /> I can drive
                  </button>
                ) : (
                  <span className="ride-ready">
                    <Check size={13} />
                    {a.transportation_status === 'not_needed'
                      ? 'No ride needed'
                      : ride
                        ? `Ride with ${ride.profiles.display_name.split(' ')[0]}`
                        : 'Ride arranged'}
                  </span>
                )}
              </div>
            </article>
          );
        })}
        {!appointments.length && (
          <Empty
            title="Nothing on the calendar"
            detail="Add an appointment and make a plan for transportation."
          />
        )}
      </div>
    </section>
  );
}
