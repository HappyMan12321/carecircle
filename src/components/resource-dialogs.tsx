'use client';
import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { Task, Appointment, CircleData } from '@/types/domain';
import { Modal, formatDate, statusLabel, type Mutation } from '@/components/ui/primitives';
import { CompletionHistory } from '@/components/tasks/completion-history';
import { TaskForm } from '@/components/tasks/task-form';
import { AppointmentForm } from '@/components/appointments/appointment-form';
import { canEditTask } from '@/features/auth/permissions';
import { useDraft } from '@/components/draft-protection';
export function ResourceDialogs({
  data,
  userId,
  mutate,
  pending,
  demo,
  taskModal,
  setTaskModal,
  appointmentModal,
  setAppointmentModal,
}: {
  data: CircleData | null;
  userId: string;
  mutate: Mutation;
  pending: boolean;
  demo: boolean;
  taskModal: Task | 'new' | null;
  setTaskModal: (v: Task | 'new' | null) => void;
  appointmentModal: Appointment | 'new' | null;
  setAppointmentModal: (v: Appointment | 'new' | null) => void;
}) {
  const [actionError, setActionError] = useState('');
  const [editing, setEditing] = useState<Task | Appointment | null>(null);
  const draft = useDraft();
  const close = () => {
    if (!pending && draft.discard()) {
      setTaskModal(null);
      setAppointmentModal(null);
    }
  };
  async function act(path: string, method: string, body?: unknown, keepOpen = false) {
    if (!draft.discard()) return;
    setActionError('');
    try {
      await mutate(path, method, body);
      if (!keepOpen) {
        setTaskModal(null);
        setAppointmentModal(null);
      }
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to save. Please try again.');
    }
  }
  if (!data) return null;
  const member = (id: string | null) =>
    data.members.find((m) => m.user_id === id)?.profiles.display_name ||
    (id ? 'Former member' : 'Unassigned');
  const deleteTask = taskModal && taskModal !== 'new' && data.role === 'owner' && (
    <button
      type="button"
      className="btn secondary danger"
      disabled={pending}
      onClick={() => {
        if (
          confirm(
            `Permanently delete “${taskModal.title}”? Its completion notes and history will be removed, and any attached files will no longer be accessible.${taskModal.recurrence !== 'none' ? ' Future repeats will stop.' : ''} This cannot be undone.`,
          )
        )
          void act(`tasks/${taskModal.id}`, 'DELETE');
      }}
    >
      <Trash2 size={18} aria-hidden="true" />
      Delete task
    </button>
  );
  const feedback = (
    <>
      {actionError && (
        <p className="form-error" role="alert">
          {actionError}
        </p>
      )}
      {pending && <p role="status">Saving your change…</p>}
    </>
  );
  return (
    <>
      {taskModal && (
        <Modal title={taskModal === 'new' ? 'New task' : taskModal.title} onClose={close}>
          {feedback}
          {taskModal !== 'new' && !editing && (
            <div className="resource-summary">
              <p className="completion-notes">
                {taskModal.description || 'No additional details.'}
              </p>
              <dl>
                <dt>Assigned to</dt>
                <dd>{member(taskModal.assigned_to)}</dd>
                <dt>Due</dt>
                <dd>{formatDate(taskModal.due_at, { dateStyle: 'full', timeStyle: 'short' })}</dd>
                <dt>Status</dt>
                <dd>{statusLabel(taskModal.status)}</dd>
                <dt>Priority</dt>
                <dd>{taskModal.priority[0].toUpperCase() + taskModal.priority.slice(1)}</dd>
                <dt>Repeat</dt>
                <dd>
                  {taskModal.recurrence === 'none'
                    ? 'Does not repeat'
                    : taskModal.recurrence[0].toUpperCase() + taskModal.recurrence.slice(1)}
                </dd>
              </dl>
              <div className="resource-actions">
                {canEditTask(data.role, userId, taskModal) &&
                  !['completed', 'cancelled'].includes(taskModal.status) && (
                    <>
                      <button
                        className="btn primary"
                        disabled={pending}
                        onClick={() =>
                          void act(`tasks/${taskModal.id}`, 'PATCH', { status: 'completed' }, true)
                        }
                      >
                        Complete task
                      </button>
                      {taskModal.assigned_to === userId && !taskModal.acknowledged_at && (
                        <button
                          className="btn secondary"
                          disabled={pending}
                          onClick={() =>
                            void act(`tasks/${taskModal.id}`, 'PATCH', { acknowledged: true }, true)
                          }
                        >
                          Accept responsibility
                        </button>
                      )}
                      <button
                        className="btn secondary"
                        disabled={pending || taskModal.status === 'needs_help'}
                        onClick={() =>
                          void act(
                            `tasks/${taskModal.id}`,
                            'PATCH',
                            { status: 'needs_help', help_requested: true },
                            true,
                          )
                        }
                      >
                        {taskModal.status === 'needs_help' ? 'Help requested' : 'Request a hand'}
                      </button>
                    </>
                  )}
                {!taskModal.assigned_to &&
                  !['completed', 'cancelled'].includes(taskModal.status) && (
                    <button
                      className="btn primary"
                      disabled={pending}
                      onClick={() => void act(`tasks/${taskModal.id}/claim`, 'POST', {}, true)}
                    >
                      I can take this
                    </button>
                  )}
                {canEditTask(data.role, userId, taskModal) && (
                  <button
                    className="btn secondary"
                    disabled={pending}
                    onClick={() => {
                      if (draft.discard()) setEditing(taskModal);
                    }}
                  >
                    Edit task
                  </button>
                )}
                {deleteTask}
              </div>
            </div>
          )}
          {(taskModal === 'new' || editing) && (
            <>
              {editing && <p className="muted">Editing task details</p>}
              <TaskForm
                members={data.members}
                userId={userId}
                owner={data.role === 'owner'}
                task={taskModal === 'new' ? undefined : (editing as Task)}
                onCancel={close}
                onSubmit={async (input) => {
                  if (editing && taskModal !== 'new' && editing.updated_at !== taskModal.updated_at)
                    throw new Error(
                      'This task changed while you were editing. Close and reopen it to review the latest details.',
                    );
                  await mutate(
                    taskModal === 'new' ? 'tasks' : `tasks/${taskModal.id}`,
                    taskModal === 'new' ? 'POST' : 'PATCH',
                    input,
                  );
                  setTaskModal(null);
                }}
              />
              {deleteTask}
            </>
          )}
          {taskModal !== 'new' && !editing && (
            <CompletionHistory
              data={data}
              task={taskModal}
              editable={canEditTask(data.role, userId, taskModal)}
              mutate={mutate}
              demo={demo}
            />
          )}
        </Modal>
      )}
      {appointmentModal && (
        <Modal
          title={appointmentModal === 'new' ? 'New appointment' : appointmentModal.title}
          onClose={close}
        >
          {feedback}
          {appointmentModal !== 'new' && !editing && (
            <div className="resource-summary">
              <p>
                {formatDate(appointmentModal.starts_at, { dateStyle: 'full', timeStyle: 'short' })}
              </p>
              <p>{appointmentModal.location}</p>
              <p className="completion-notes">{appointmentModal.description}</p>
              <dl>
                <dt>Responsible member</dt>
                <dd>{member(appointmentModal.responsible_member)}</dd>
                <dt>Transportation</dt>
                <dd>
                  {appointmentModal.transportation_status === 'not_needed'
                    ? 'No ride needed'
                    : appointmentModal.transportation_status === 'needed_unassigned'
                      ? 'Ride needed'
                      : `${appointmentModal.transportation_status === 'completed' ? 'Completed' : 'Arranged'} · ${member(appointmentModal.transportation_provider)}`}
                </dd>
              </dl>
              <h3>Preparation</h3>
              <p className="completion-notes">
                {appointmentModal.preparation_notes || 'No preparation notes.'}
              </p>
              <h3>Follow-up</h3>
              <p className="completion-notes">
                {appointmentModal.follow_up_notes || 'No follow-up notes.'}
              </p>
              <div className="resource-actions">
                {appointmentModal.responsible_member === userId &&
                  !appointmentModal.acknowledged_at && (
                    <button
                      className="btn secondary"
                      disabled={pending}
                      onClick={() =>
                        void act(
                          `appointments/${appointmentModal.id}/acknowledge`,
                          'POST',
                          {},
                          true,
                        )
                      }
                    >
                      Accept responsibility
                    </button>
                  )}
                {appointmentModal.transportation_status === 'needed_unassigned' && (
                  <button
                    className="btn primary"
                    disabled={pending}
                    onClick={() =>
                      void act(
                        `appointments/${appointmentModal.id}/transportation`,
                        'POST',
                        {},
                        true,
                      )
                    }
                  >
                    I can drive
                  </button>
                )}
                {data.role === 'owner' && (
                  <button
                    className="btn secondary"
                    disabled={pending}
                    onClick={() => setEditing(appointmentModal)}
                  >
                    Edit appointment
                  </button>
                )}
              </div>
            </div>
          )}
          {(appointmentModal === 'new' || editing) && data.role === 'owner' && (
            <>
              <AppointmentForm
                members={data.members}
                appointment={appointmentModal === 'new' ? undefined : (editing as Appointment)}
                onCancel={close}
                onSubmit={async (input) => {
                  if (
                    editing &&
                    appointmentModal !== 'new' &&
                    editing.updated_at !== appointmentModal.updated_at
                  )
                    throw new Error(
                      'This appointment changed while you were editing. Close and reopen it to review the latest details.',
                    );
                  await mutate(
                    appointmentModal === 'new'
                      ? 'appointments'
                      : `appointments/${appointmentModal.id}`,
                    appointmentModal === 'new' ? 'POST' : 'PATCH',
                    input,
                  );
                  setAppointmentModal(null);
                }}
              />
              {appointmentModal !== 'new' && (
                <button
                  className="text-btn danger"
                  disabled={pending}
                  onClick={() => {
                    if (confirm('Delete this appointment?'))
                      void act(`appointments/${appointmentModal.id}`, 'DELETE');
                  }}
                >
                  Delete appointment
                </button>
              )}
            </>
          )}
        </Modal>
      )}
    </>
  );
}
