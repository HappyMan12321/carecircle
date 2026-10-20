import type { Task } from '@/types/domain';
import { active, overdue } from '@/features/summaries/rules';

const taskFilters = [
  'active',
  'all',
  'mine',
  'today',
  'overdue',
  'unassigned',
  'needs_help',
  'completed',
  'cancelled',
] as const;
export type TaskFilter = (typeof taskFilters)[number];
export function taskFilter(value: unknown): TaskFilter {
  return taskFilters.includes(value as TaskFilter) ? (value as TaskFilter) : 'active';
}
export function dueToday(task: Task, now = new Date()) {
  return !!task.due_at && new Date(task.due_at).toDateString() === now.toDateString();
}
export function matchesTaskFilter(
  task: Task,
  filter: TaskFilter,
  userId: string,
  now = new Date(),
) {
  if (filter === 'all') return true;
  if (filter === 'active') return active(task);
  if (filter === 'mine') return active(task) && task.assigned_to === userId;
  if (filter === 'today') return active(task) && dueToday(task, now);
  if (filter === 'overdue') return overdue(task, now);
  return task.status === filter;
}
export function workspaceView(value: unknown) {
  return typeof value === 'string' &&
    ['overview', 'tasks', 'appointments', 'members', 'activity', 'settings', 'calendar'].includes(
      value,
    )
    ? value
    : 'overview';
}
