'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, X, ArrowUpRight, Heart } from 'lucide-react';
import { useCircle } from '@/features/circles/use-circle';
import { DEMO_USER } from '@/features/circles/demo';
import type { Task, Appointment } from '@/types/domain';
import { Safety, Empty } from '@/components/ui/primitives';
import { CareCalendar } from '@/components/care-calendar';
import { TaskList } from '@/components/tasks/task-list';
import { AppointmentList } from '@/components/appointments/appointment-list';
import { Dashboard } from '@/components/dashboard';
import { Members } from '@/components/circles/members';
import { ActivityFeed } from '@/components/activity-feed';
import { WorkspaceSidebar } from './workspace-sidebar';
import { WorkspaceTopbar } from './workspace-topbar';
import { ResourceDialogs } from './resource-dialogs';
import { SettingsPanel } from './settings-panel';
import { useDraft } from '@/components/draft-protection';
import { taskFilter } from '@/features/circles/filters';
export function CareWorkspace({
  initialView = 'overview',
  initialFilter,
  initialDate,
  circleId,
  userId = DEMO_USER,
  displayName = 'Maria Chen',
  demo = false,
}: {
  initialView?: string;
  initialFilter?: string;
  initialDate?: string;
  circleId?: string;
  userId?: string;
  displayName?: string;
  demo?: boolean;
}) {
  const router = useRouter();
  const draft = useDraft();
  const [mobile, setMobile] = useState(false),
    [taskModal, setTaskModal] = useState<Task | 'new' | null>(null),
    [appointmentModal, setAppointmentModal] = useState<Appointment | 'new' | null>(null);
  const state = useCircle(demo, circleId),
    { data, circles, loading, error, feedback, mutate, pending } = state;
  const view = initialView;
  const safeMutate = async (path: string, method: string, body?: unknown) => {
    try {
      await mutate(path, method, body);
    } catch {
      /* Errors are displayed in the workspace. */
    }
  };
  function navigate(next: string, filter?: string) {
    if (next === view && !filter) {
      setMobile(false);
      return;
    }
    if (!draft.discard()) return;
    setMobile(false);
    if (demo)
      router.push(`/demo?view=${next}${filter ? `&filter=${encodeURIComponent(filter)}` : ''}`);
    else
      router.push(
        next === 'settings'
          ? '/settings'
          : `/circles/${data?.circle.id}${next === 'overview' ? '' : `/${next}`}${filter ? `?filter=${encodeURIComponent(filter)}` : ''}`,
      );
  }
  const person =
    data?.members.find((m) => m.user_id === userId)?.profiles.display_name || displayName;
  return (
    <div className="app-shell">
      <WorkspaceSidebar
        mobile={mobile}
        setMobile={setMobile}
        demo={demo}
        circles={circles}
        data={data}
        view={view}
        navigate={navigate}
        person={person}
        onError={state.setError}
      />
      {mobile && (
        <button
          className="nav-overlay"
          aria-label="Close navigation"
          onClick={() => setMobile(false)}
        />
      )}
      <div className="workspace">
        <WorkspaceTopbar
          setMobile={setMobile}
          view={view}
          person={person}
          demo={demo}
          onError={state.setError}
        />
        {feedback && (
          <div className="toast" role="status">
            {feedback}
            <button
              className="icon-btn"
              onClick={() => state.setFeedback('')}
              aria-label="Dismiss notification"
            >
              <X size={15} />
            </button>
          </div>
        )}
        <main className="main-content">
          {demo && (
            <div className="demo-banner">
              <span>
                <strong>Fictional demo</strong> · Changes stay in this browser. No family data is
                connected.
              </span>
              <button
                onClick={() => {
                  localStorage.removeItem('carecircle-demo-v1');
                  void state.load();
                }}
              >
                Reset demo
              </button>
              <Link href="/register">
                Create your circle <ArrowUpRight size={12} />
              </Link>
            </div>
          )}
          {!loading && data && (
            <div className={`freshness-bar ${state.refreshError ? 'is-stale' : ''}`}>
              <span role={state.refreshError ? 'alert' : undefined}>
                {state.refreshError ||
                  (state.updatedAt
                    ? `Updated ${new Date(state.updatedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })} · Checks every 30 seconds`
                    : 'Checking for updates…')}
              </span>
              <button className="text-btn" disabled={pending} onClick={() => void state.load()}>
                Refresh
              </button>
            </div>
          )}
          {error && (
            <div className="alert error" role="alert">
              <p>{error}</p>
              <button className="text-btn" onClick={() => void state.load()}>
                Retry
              </button>
              <button
                className="icon-btn"
                aria-label="Dismiss error"
                onClick={() => state.setError('')}
              >
                <X size={16} />
              </button>
            </div>
          )}
          {loading ? (
            <div className="loading" role="status">
              <span className="spinner" />
              Bringing your circle together…
            </div>
          ) : !data ? (
            <section className="panel onboarding">
              <span className="onboarding-art" aria-hidden="true">
                ✳
              </span>
              <h1>A little help starts here.</h1>
              <p>Create a private space for the people who care.</p>
              <Link className="btn primary" href="/circles/new">
                <Plus size={17} /> Create a care circle
              </Link>
              <Empty
                title="Have an invitation?"
                detail="Open the secure invitation link shared by your family."
              />
            </section>
          ) : (
            <>
              {view !== 'overview' && (
                <div className="page-heading">
                  <div>
                    <div className="eyebrow">{data.circle.name}</div>
                    <h1>
                      {view === 'tasks'
                        ? 'Tasks'
                        : view === 'appointments'
                          ? 'Appointments'
                          : view === 'calendar'
                            ? 'Calendar'
                            : view === 'members'
                              ? 'Members & invitations'
                              : view === 'activity'
                                ? 'Activity'
                                : 'Settings'}
                    </h1>
                    <p>
                      {view === 'tasks'
                        ? 'See what needs doing, and where you can lend a hand.'
                        : view === 'appointments'
                          ? 'The when, the where, and the getting there.'
                          : view === 'calendar'
                            ? 'Completed tasks, things to do, and scheduled visits in one place.'
                            : view === 'members'
                              ? 'Everyone has something to give.'
                              : 'A shared space that works for your family.'}
                    </p>
                  </div>
                  {view === 'tasks' ? (
                    <button className="btn primary" onClick={() => setTaskModal('new')}>
                      <Plus size={17} /> New task
                    </button>
                  ) : view === 'appointments' && data.role === 'owner' ? (
                    <button className="btn primary" onClick={() => setAppointmentModal('new')}>
                      <Plus size={17} /> Add appointment
                    </button>
                  ) : null}
                </div>
              )}
              {view === 'overview' && (
                <Dashboard
                  data={data}
                  userId={userId}
                  mutate={safeMutate}
                  onTask={setTaskModal}
                  onAppointment={setAppointmentModal}
                  onNewTask={() => setTaskModal('new')}
                  onNewAppointment={() => setAppointmentModal('new')}
                  onNavigate={navigate}
                  demo={demo}
                  pending={pending}
                />
              )}
              {view === 'tasks' && (
                <>
                  <TaskList
                    data={data}
                    userId={userId}
                    mutate={safeMutate}
                    onEdit={setTaskModal}
                    onNew={() => setTaskModal('new')}
                    filter={taskFilter(initialFilter)}
                    onFilter={(filter) => navigate('tasks', filter)}
                    pending={pending}
                  />
                </>
              )}
              {view === 'appointments' && (
                <AppointmentList
                  data={data}
                  mutate={safeMutate}
                  onEdit={setAppointmentModal}
                  onNew={() => setAppointmentModal('new')}
                  filter={initialFilter === 'rides' ? 'rides' : 'all'}
                  onFilter={(filter) => navigate('appointments', filter)}
                  pending={pending}
                />
              )}
              {view === 'calendar' && (
                <CareCalendar
                  data={data}
                  date={initialDate}
                  onTask={setTaskModal}
                  onAppointment={setAppointmentModal}
                  onDate={(date) =>
                    router.push(
                      demo
                        ? `/demo?view=calendar&date=${date}`
                        : `/circles/${data.circle.id}/calendar?date=${date}`,
                    )
                  }
                />
              )}
              {view === 'members' && (
                <Members
                  data={data}
                  userId={userId}
                  demo={demo}
                  mutate={mutate}
                  onTask={setTaskModal}
                />
              )}
              {view === 'activity' && (
                <ActivityFeed
                  data={data}
                  mutate={mutate}
                  onTask={setTaskModal}
                  onAppointment={setAppointmentModal}
                />
              )}
              {view === 'settings' && (
                <SettingsPanel
                  data={data}
                  displayName={person}
                  demo={demo}
                  onSaved={() => void state.load()}
                />
              )}
              <div className="workspace-footer">
                <span>
                  <Heart size={13} /> A little coordination. A lot of care.
                </span>
                <Link href={demo ? '/register' : '/circles/new'}>+ Create another circle</Link>
              </div>
              <Safety />
            </>
          )}
        </main>
      </div>
      {data &&
        ['overview', 'tasks', 'appointments'].includes(view) &&
        (view !== 'appointments' || data.role === 'owner') && (
          <button
            className="floating-add"
            aria-label={view === 'appointments' ? 'Create an appointment' : 'Create a task'}
            onClick={() =>
              view === 'appointments' ? setAppointmentModal('new') : setTaskModal('new')
            }
          >
            <Plus size={24} />
          </button>
        )}
      <ResourceDialogs
        key={`${typeof taskModal === 'object' ? taskModal?.id : taskModal}-${typeof appointmentModal === 'object' ? appointmentModal?.id : appointmentModal}`}
        data={data}
        userId={userId}
        mutate={mutate}
        pending={pending}
        taskModal={
          taskModal && taskModal !== 'new'
            ? data?.tasks.find((t) => t.id === taskModal.id) || taskModal
            : taskModal
        }
        demo={demo}
        setTaskModal={setTaskModal}
        appointmentModal={
          appointmentModal && appointmentModal !== 'new'
            ? data?.appointments.find((a) => a.id === appointmentModal.id) || appointmentModal
            : appointmentModal
        }
        setAppointmentModal={setAppointmentModal}
      />
    </div>
  );
}
