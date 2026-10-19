'use client';
import type { Task, Appointment, CircleData } from '@/types/domain';
import { Modal, formatDate, type Mutation } from '@/components/ui/primitives';
import { TaskForm } from '@/components/tasks/task-form';
import { AppointmentForm } from '@/components/appointments/appointment-form';
import { canEditTask } from '@/features/auth/permissions';
export function ResourceDialogs({
  data,
  userId,
  mutate,
  safeMutate,
  taskModal,
  setTaskModal,
  appointmentModal,
  setAppointmentModal,
}: {
  data: CircleData | null;
  userId: string;
  mutate: Mutation;
  safeMutate: Mutation;
  taskModal: Task | 'new' | null;
  setTaskModal: (v: Task | 'new' | null) => void;
  appointmentModal: Appointment | 'new' | null;
  setAppointmentModal: (v: Appointment | 'new' | null) => void;
}) {
  return (
    <>
      {' '}
      {taskModal && data && (
        <Modal
          title={taskModal === 'new' ? 'A little task, a big help' : taskModal.title}
          onClose={() => setTaskModal(null)}
        >
          {taskModal === 'new' || canEditTask(data.role, userId, taskModal) ? (
            <>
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
                  {!taskModal.acknowledged_at && taskModal.assigned_to === userId && (
                    <button
                      className="btn secondary"
                      onClick={() =>
                        void safeMutate(`tasks/${taskModal.id}`, 'PATCH', {
                          acknowledged: true,
                        }).then(() => setTaskModal(null))
                      }
                    >
                      Acknowledge responsibility
                    </button>
                  )}
                  <button
                    className="text-btn"
                    onClick={() =>
                      void safeMutate(`tasks/${taskModal.id}`, 'PATCH', {
                        status: 'needs_help',
                        help_requested: true,
                      }).then(() => setTaskModal(null))
                    }
                  >
                    Request a hand
                  </button>
                  {data.role === 'owner' && (
                    <button
                      className="text-btn danger"
                      onClick={() => {
                        if (confirm('Delete this task and its completion history?'))
                          void safeMutate(`tasks/${taskModal.id}`, 'DELETE').then(() =>
                            setTaskModal(null),
                          );
                      }}
                    >
                      Delete task
                    </button>
                  )}
                </div>
              )}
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
                  onClick={() =>
                    void safeMutate(`tasks/${taskModal.id}/claim`, 'POST', {}).then(() =>
                      setTaskModal(null),
                    )
                  }
                >
                  I can take this
                </button>
              )}
            </div>
          )}
        </Modal>
      )}
      {appointmentModal && data && (
        <Modal
          title={appointmentModal === 'new' ? 'Make a plan for the visit' : appointmentModal.title}
          onClose={() => setAppointmentModal(null)}
        >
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
                    onClick={() => {
                      if (confirm('Delete this appointment?'))
                        void safeMutate(`appointments/${appointmentModal.id}`, 'DELETE').then(() =>
                          setAppointmentModal(null),
                        );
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
                      onClick={() =>
                        void safeMutate(
                          `appointments/${appointmentModal.id}/acknowledge`,
                          'POST',
                          {},
                        ).then(() => setAppointmentModal(null))
                      }
                    >
                      Acknowledge responsibility
                    </button>
                  )}
                {appointmentModal.transportation_status === 'needed_unassigned' && (
                  <button
                    className="btn primary"
                    onClick={() =>
                      void safeMutate(
                        `appointments/${appointmentModal.id}/transportation`,
                        'POST',
                        {},
                      ).then(() => setAppointmentModal(null))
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
