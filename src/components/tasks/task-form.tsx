'use client';
import { useDraft } from '@/components/draft-protection';
import { useState } from 'react';
import type { Member, Task } from '@/types/domain';
export function localInput(value: string | null) {
  if (!value) return '';
  const d = new Date(value);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
export function TaskForm({
  members,
  task,
  onSubmit,
  onCancel,
  owner = true,
  userId,
}: {
  members: Member[];
  task?: Task;
  onSubmit: (input: unknown) => Promise<void>;
  onCancel: () => void;
  owner?: boolean;
  userId: string;
}) {
  const draft = useDraft();
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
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
            ...(task ? { expected_updated_at: task.updated_at } : {}),
            title: f.get('title'),
            description: f.get('description'),
            assigned_to: f.get('assigned_to') || null,
            due_at: f.get('due_at') ? new Date(String(f.get('due_at'))).toISOString() : null,
            priority: f.get('priority'),
            category: f.get('category'),
            recurrence: f.get('recurrence'),
            ...(task
              ? { status: f.get('status'), help_requested: f.get('status') === 'needs_help' }
              : {}),
          });
        } catch (e) {
          setError(e instanceof Error ? e.message : 'Unable to save task.');
        } finally {
          setBusy(false);
        }
      }}
    >
      <label className="span-2">
        Task title
        <input
          name="title"
          required
          maxLength={160}
          autoFocus
          placeholder="What needs to get done?"
          defaultValue={task?.title}
        />
      </label>
      <label className="span-2">
        Description <span className="optional">optional</span>
        <textarea
          name="description"
          maxLength={2000}
          rows={3}
          placeholder="A few details to help your circle"
          defaultValue={task?.description}
        />
      </label>
      <label>
        Assigned to
        <select aria-label="Assigned to" name="assigned_to" defaultValue={task?.assigned_to || ''}>
          {(owner || !task) && <option value="">Unassigned</option>}
          {members
            .filter((m) => owner || m.user_id === userId)
            .map((m) => (
              <option value={m.user_id} key={m.user_id}>
                {m.profiles.display_name}
              </option>
            ))}
        </select>
      </label>
      <label>
        Due date & time
        <input
          name="due_at"
          type="datetime-local"
          defaultValue={localInput(task?.due_at || null)}
        />
      </label>
      <label>
        Priority
        <select aria-label="Priority" name="priority" defaultValue={task?.priority || 'normal'}>
          <option value="low">Low</option>
          <option value="normal">Normal</option>
          <option value="high">High</option>
        </select>
      </label>
      <label>
        Category
        <select
          aria-label="Category"
          name="category"
          defaultValue={task?.category || 'Everyday care'}
        >
          {['Everyday care', 'Errands', 'Home', 'Companionship', 'Other'].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <label>
        Repeat
        <select aria-label="Repeat" name="recurrence" defaultValue={task?.recurrence || 'none'}>
          <option value="none">Does not repeat</option>
          <option value="daily">Daily</option>
          <option value="weekly">Weekly</option>
        </select>
      </label>
      {task && (
        <label>
          Status
          <select aria-label="Status" name="status" defaultValue={task.status}>
            {['unassigned', 'open', 'in_progress', 'needs_help', 'completed', 'cancelled'].map(
              (s) => (
                <option key={s} value={s}>
                  {s.replaceAll('_', ' ')}
                </option>
              ),
            )}
          </select>
        </label>
      )}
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
          {busy ? 'Saving…' : task ? 'Save changes' : 'Create task'}
        </button>
      </footer>
    </form>
  );
}
