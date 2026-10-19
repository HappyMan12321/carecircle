import type { CircleData } from '@/types/domain';
export const DEMO_USER = '10000000-0000-4000-8000-000000000001';
const james = '10000000-0000-4000-8000-000000000002',
  sarah = '10000000-0000-4000-8000-000000000003',
  alex = '10000000-0000-4000-8000-000000000004',
  circle = '20000000-0000-4000-8000-000000000001';
export function demoData(): CircleData {
  const now = new Date();
  const at = (days: number, hour: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() + days);
    d.setHours(hour, 0, 0, 0);
    return d.toISOString();
  };
  const stamp = at(-3, 9);
  const tasks = [
    {
      title: 'Pick up groceries for the week',
      assigned_to: james,
      due_at: at(0, 17),
      category: 'Errands',
      priority: 'normal',
      status: 'open',
      acknowledged_at: stamp,
    },
    {
      title: 'Evening check-in with Mom',
      assigned_to: sarah,
      due_at: at(-1, 19),
      category: 'Companionship',
      priority: 'high',
      status: 'needs_help',
      help_requested: true,
      acknowledged_at: stamp,
    },
    {
      title: 'Help with the garden',
      assigned_to: null,
      due_at: at(1, 10),
      category: 'Home',
      priority: 'normal',
      status: 'unassigned',
    },
    {
      title: 'Sunday lunch together',
      assigned_to: DEMO_USER,
      due_at: at(0, 12),
      category: 'Companionship',
      priority: 'normal',
      status: 'in_progress',
      acknowledged_at: stamp,
    },
    {
      title: 'Set up the new reading lamp',
      assigned_to: alex,
      due_at: at(2, 15),
      category: 'Home',
      priority: 'low',
      status: 'open',
      acknowledged_at: stamp,
    },
    {
      title: 'Drop off the library books',
      assigned_to: DEMO_USER,
      due_at: at(0, 9),
      category: 'Errands',
      priority: 'normal',
      status: 'completed',
      completed_at: at(0, 9),
      acknowledged_at: stamp,
    },
  ].map((t, i) => ({
    id: `30000000-0000-4000-8000-00000000000${i + 1}`,
    circle_id: circle,
    description: '',
    created_by: DEMO_USER,
    recurrence: 'none',
    help_requested: false,
    acknowledged_at: null,
    completed_at: null,
    created_at: stamp,
    updated_at: stamp,
    ...t,
  }));
  return {
    circle: {
      id: circle,
      name: 'Mom’s care circle',
      description: 'A little teamwork for the person who’s always been there for us.',
      care_recipients: [{ preferred_name: 'Evelyn' }],
    },
    role: 'owner',
    members: [
      { user_id: DEMO_USER, role: 'owner', profiles: { display_name: 'Maria Chen' } },
      { user_id: james, role: 'member', profiles: { display_name: 'James Chen' } },
      { user_id: sarah, role: 'member', profiles: { display_name: 'Sarah Chen' } },
      { user_id: alex, role: 'member', profiles: { display_name: 'Alex Chen' } },
    ],
    tasks,
    appointments: [
      {
        id: '40000000-0000-4000-8000-000000000001',
        circle_id: circle,
        title: 'Routine check-up',
        description: '',
        starts_at: at(1, 10),
        location: 'Oak Street Clinic',
        responsible_member: james,
        transportation_status: 'needed_unassigned',
        transportation_provider: null,
        preparation_notes: 'Bring appointment confirmation.',
        follow_up_notes: '',
        acknowledged_at: stamp,
        created_at: stamp,
        updated_at: stamp,
      },
      {
        id: '40000000-0000-4000-8000-000000000002',
        circle_id: circle,
        title: 'Community center visit',
        description: '',
        starts_at: at(3, 14),
        location: 'Maple Community Center',
        responsible_member: DEMO_USER,
        transportation_status: 'arranged',
        transportation_provider: DEMO_USER,
        preparation_notes: '',
        follow_up_notes: '',
        acknowledged_at: stamp,
        created_at: stamp,
        updated_at: stamp,
      },
    ],
    completions: [
      {
        task_id: tasks[5].id,
        completed_by: DEMO_USER,
        completed_at: at(0, 9),
        occurrence_due_at: tasks[5].due_at,
      },
    ],
    activity: [
      {
        id: crypto.randomUUID(),
        actor_id: DEMO_USER,
        action: 'task_completed',
        resource_id: tasks[5].id,
        created_at: at(0, 9),
        detail: null,
      },
      {
        id: crypto.randomUUID(),
        actor_id: james,
        action: 'task_claimed',
        resource_id: tasks[0].id,
        created_at: at(-1, 14),
        detail: null,
      },
    ],
  } as CircleData;
}
