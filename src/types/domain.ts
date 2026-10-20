export type Role = 'owner' | 'member';
export type Status =
  'unassigned' | 'open' | 'in_progress' | 'needs_help' | 'completed' | 'cancelled';
export type Member = { user_id: string; role: Role; profiles: { display_name: string } };
export type Circle = {
  id: string;
  name: string;
  description: string;
  care_recipients?: { preferred_name: string }[];
};
export type Task = {
  id: string;
  circle_id: string;
  title: string;
  description: string;
  created_by: string;
  assigned_to: string | null;
  due_at: string | null;
  priority: 'low' | 'normal' | 'high';
  status: Status;
  category: string;
  recurrence: 'none' | 'daily' | 'weekly';
  help_requested: boolean;
  acknowledged_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};
export type Appointment = {
  id: string;
  circle_id: string;
  title: string;
  description: string;
  starts_at: string;
  location: string;
  responsible_member: string | null;
  transportation_status: 'not_needed' | 'needed_unassigned' | 'arranged' | 'completed';
  transportation_provider: string | null;
  preparation_notes: string;
  follow_up_notes: string;
  acknowledged_at: string | null;
  created_at: string;
  updated_at: string;
};
export type Activity = {
  id: string;
  actor_id: string | null;
  action: string;
  resource_id: string | null;
  created_at: string;
  detail: string | null;
};
export type Notification = {
  id: string;
  kind: string;
  message: string;
  circle_id: string | null;
  read_at: string | null;
  created_at: string;
};
export type Completion = {
  id?: string;
  notes?: string;
  undone_at?: string | null;
  task_id: string;
  completed_by: string;
  completed_at: string;
  occurrence_due_at: string | null;
};
export type CircleData = {
  circle: Circle;
  role: Role;
  members: Member[];
  tasks: Task[];
  appointments: Appointment[];
  activity: Activity[];
  completions: Completion[];
};
export type Gap = {
  id: string;
  resourceId: string;
  kind:
    'overdue' | 'unassigned' | 'help' | 'transportation' | 'unacknowledged' | 'recurring_missed';
  title: string;
  detail: string;
  severity: 'urgent' | 'attention';
  resource: 'task' | 'appointment';
};
