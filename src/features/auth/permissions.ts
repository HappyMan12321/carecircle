import type { Role, Task } from '@/types/domain';
export const canManage = (role: Role) => role === 'owner';
export const canEditTask = (role: Role, userId: string, task: Task) =>
  role === 'owner' || task.assigned_to === userId;
export const canClaim = (userId: string, task: Task) =>
  !!userId && !task.assigned_to && !['completed', 'cancelled'].includes(task.status);
