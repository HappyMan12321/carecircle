'use client';
import { useDraft } from '@/components/draft-protection';
import { useState } from 'react';
import type { Appointment, Member } from '@/types/domain';
import { localInput } from '@/components/tasks/task-form';
export function AppointmentForm({
  members,
  appointment: a,
  onSubmit,
  onCancel,
}: {
  members: Member[];
  appointment?: Appointment;
  onSubmit: (input: unknown) => Promise<void>;
  onCancel: () => void;
}) {
  const draft = useDraft();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const people = (name: string, value: string | null) => (
    <select
      aria-label={name === 'responsible_member' ? 'Responsible member' : 'Transportation provider'}
      name={name}
      defaultValue={value || ''}
    >
      <option value="">Unassigned</option>
      {members.map((m) => (
        <option key={m.user_id} value={m.user_id}>
          {m.profiles.display_name}
        </option>
      ))}
    </select>
  );
  return (
    <form
      className="form-grid"
      onChange={draft.changed}
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError('');
        const f = new FormData(e.currentTarget);
        try {
          await onSubmit({
            ...(a ? { expected_updated_at: a.updated_at } : {}),
            title: f.get('title'),
            description: f.get('description'),
            starts_at: new Date(String(f.get('starts_at'))).toISOString(),
            location: f.get('location'),
            responsible_member: f.get('responsible_member') || null,
            transportation_status: f.get('transportation_status'),
            transportation_provider: f.get('transportation_provider') || null,
            preparation_notes: f.get('preparation_notes'),
            follow_up_notes: f.get('follow_up_notes'),
          });
        } catch (e) {
          setError(e instanceof Error ? e.message : 'Unable to save appointment.');
        } finally {
          setBusy(false);
        }
      }}
    >
      <label className="span-2">
        Appointment title
        <input name="title" required autoFocus maxLength={160} defaultValue={a?.title} />
      </label>
      <label>
        Date & time
        <input
          name="starts_at"
          type="datetime-local"
          required
          defaultValue={localInput(a?.starts_at || null)}
        />
      </label>
      <label>
        Location
        <input name="location" maxLength={300} defaultValue={a?.location} />
      </label>
      <label className="span-2">
        Description
        <textarea name="description" maxLength={2000} rows={2} defaultValue={a?.description} />
      </label>
      <label>Responsible member{people('responsible_member', a?.responsible_member || null)}</label>
      <label>
        Transportation
        <select
          aria-label="Transportation"
          name="transportation_status"
          defaultValue={a?.transportation_status || 'needed_unassigned'}
        >
          <option value="needed_unassigned">Ride needed</option>
          <option value="not_needed">Not needed</option>
          <option value="arranged">Arranged</option>
          <option value="completed">Completed</option>
        </select>
      </label>
      <label className="span-2">
        Transportation provider
        {people('transportation_provider', a?.transportation_provider || null)}
      </label>
      <label className="span-2">
        Preparation notes
        <textarea
          name="preparation_notes"
          rows={2}
          maxLength={2000}
          defaultValue={a?.preparation_notes}
        />
      </label>
      <label className="span-2">
        Follow-up notes
        <textarea
          name="follow_up_notes"
          rows={2}
          maxLength={2000}
          defaultValue={a?.follow_up_notes}
        />
      </label>
      {error && (
        <p role="alert" className="form-error span-2">
          {error}
        </p>
      )}
      <footer className="form-footer span-2">
        <button type="button" className="btn secondary" onClick={onCancel}>
          Cancel
        </button>
        <button className="btn primary" disabled={busy}>
          {busy ? 'Saving…' : a ? 'Save changes' : 'Add appointment'}
        </button>
      </footer>
    </form>
  );
}
