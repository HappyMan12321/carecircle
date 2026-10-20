'use client';
import { useState } from 'react';
import type { Task, Appointment, CircleData } from '@/types/domain';
import { Modal, formatDate, type Mutation } from '@/components/ui/primitives';
import { CompletionHistory } from '@/components/tasks/completion-history';
import { TaskForm } from '@/components/tasks/task-form';
import { AppointmentForm } from '@/components/appointments/appointment-form';
import { canEditTask } from '@/features/auth/permissions';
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
  async function act(path: string, method: string, body?: unknown) {
    setActionError('');
    try {
      await mutate(path, method, body);
      setTaskModal(null);
      setAppointmentModal(null);
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'The change could not be saved. Please try again.',
      );
    }
  }
  return (
    <>
      {' '}
      {taskModal && data && (
        <Modal
          title={taskModal === 'new' ? 'A little task, a big help' : taskModal.title}
          onClose={() => setTaskModal(null)}
        >
          {actionError && (
            <p className="form-error" role="alert">
              {actionError}
            </p>
          )}
          {pending && <p role="status">Saving your change…</p>}
          {taskModal === 'new' || canEditTask(data.role, userId, taskModal) ? (
            <>
              <details
                className="task-details-disclosure"
                open={taskModal === 'new' || taskModal.status !== 'completed'}
              >
                <summary>Task details</summary>
                <TaskForm
                  members={data.members}
                  userId={userId}
                  owner={data.role === 'owner'}
                  task={taskModal === 'new' ? undefined : taskModal}
                  onCancel={() => setTaskModal(null)}
                  onSubmit={async (input) => {
                    await mutate(
                      taskModal === 'new' ? 'tasks' : `tasks/${taskModal.id}`,
                      taskModal === 'new' ? 'POST' : 'PATCH',
                      input,
                    );
                    setTaskModal(null);
                  }}
                />
                {taskModal !== 'new' && (
                  <div className="detail-actions">
                    {taskModal.status !== 'completed' &&
                      !taskModal.acknowledged_at &&
                      taskModal.assigned_to === userId && (
                        <button
                          className="btn secondary"
                          disabled={pending}
                          onClick={() =>
                            void act(`tasks/${taskModal.id}`, 'PATCH', {
                              acknowledged: true,
                            })
                          }
                        >
                          Acknowledge responsibility
                        </button>
                      )}
                    {taskModal.status !== 'completed' && (
                      <button
                        className="text-btn"
                        disabled={pending}
                        onClick={() =>
                          void act(`tasks/${taskModal.id}`, 'PATCH', {
                            status: 'needs_help',
                            help_requested: true,
                          })
                        }
                      >
                        Request a hand
                      </button>
                    )}
                    {data.role === 'owner' && (
                      <button
                        className="text-btn danger"
                        disabled={pending}
                        onClick={() => {
                          if (confirm('Delete this task and its completion history?'))
                            void act(`tasks/${taskModal.id}`, 'DELETE');
                        }}
                      >
                        Delete task
                      </button>
                    )}
                  </div>
                )}
              </details>
            </>
          ) : (
            <div className="task-details">
              <p>{taskModal.description || 'No additional details.'}</p>
              <dl>
                <dt>Due</dt>
                <dd>{formatDate(taskModal.due_at, { dateStyle: 'medium', timeStyle: 'short' })}</dd>
                <dt>Status</dt>
                <dd>{taskModal.status.replaceAll('_', ' ')}</dd>
                <dt>Category</dt>
                <dd>{taskModal.category}</dd>
              </dl>
              {!taskModal.assigned_to && (
                <button
                  className="btn primary"
                  disabled={pending}
                  onClick={() => void act(`tasks/${taskModal.id}/claim`, 'POST', {})}
                >
                  I can take this
                </button>
              )}
            </div>
          )}
          {taskModal !== 'new' && (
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
      {appointmentModal && data && (
        <Modal
          title={appointmentModal === 'new' ? 'Make a plan for the visit' : appointmentModal.title}
          onClose={() => setAppointmentModal(null)}
        >
          {actionError && (
            <p className="form-error" role="alert">
              {actionError}
            </p>
          )}
          {pending && <p role="status">Saving your change…</p>}
          {data.role === 'owner' ? (
            <>
              <AppointmentForm
                members={data.members}
                appointment={appointmentModal === 'new' ? undefined : appointmentModal}
                onCancel={() => setAppointmentModal(null)}
                onSubmit={async (input) => {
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
                <div className="detail-actions">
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
                </div>
              )}
            </>
          ) : (
            appointmentModal !== 'new' && (
              <div className="task-details">
                <p>
                  {formatDate(appointmentModal.starts_at, {
                    dateStyle: 'full',
                    timeStyle: 'short',
                  })}
                </p>
                <p>{appointmentModal.location}</p>
                <p>{appointmentModal.description}</p>
                <h3>Preparation</h3>
                <p>{appointmentModal.preparation_notes || 'No preparation notes.'}</p>
                <h3>Follow-up</h3>
                <p>{appointmentModal.follow_up_notes || 'No follow-up notes.'}</p>
                {appointmentModal.responsible_member === userId &&
                  !appointmentModal.acknowledged_at && (
                    <button
                      className="btn secondary"
                      disabled={pending}
                      onClick={() =>
                        void act(`appointments/${appointmentModal.id}/acknowledge`, 'POST', {})
                      }
                    >
                      Acknowledge responsibility
                    </button>
                  )}
                {appointmentModal.transportation_status === 'needed_unassigned' && (
                  <button
                    className="btn primary"
                    disabled={pending}
                    onClick={() =>
                      void act(`appointments/${appointmentModal.id}/transportation`, 'POST', {})
                    }
                  >
                    I can drive
                  </button>
                )}
              </div>
            )
          )}
        </Modal>
      )}
    </>
  );
}
