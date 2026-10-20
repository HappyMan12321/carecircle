import type { CircleData } from '@/types/domain';
import { active } from '@/features/summaries/rules';
export type CalendarEvent = {
  id: string;
  resourceId: string;
  kind: 'completed' | 'due' | 'appointment';
  title: string;
  at: string;
  memberId: string | null;
};
export function dayKey(date: Date | string) {
  const d = typeof date === 'string' ? new Date(date) : date;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function calendarDate(value: unknown, fallback = new Date()): Date {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return new Date(fallback.getFullYear(), fallback.getMonth(), fallback.getDate(), 12);
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day, 12);
  return year >= 1970 && year <= 2199 && dayKey(date) === value
    ? date
    : calendarDate(undefined, fallback);
}
export function monthDays(date: Date) {
  const start = new Date(date.getFullYear(), date.getMonth(), 1, 12);
  return Array.from(
    { length: 42 },
    (_, index) => new Date(start.getFullYear(), start.getMonth(), index - start.getDay() + 1, 12),
  );
}
export function calendarEvents(data: CircleData): CalendarEvent[] {
  const tasks = new Map(data.tasks.map((t) => [t.id, t]));
  return [
    ...data.tasks
      .filter((t) => active(t) && t.due_at)
      .map((t) => ({
        id: `due-${t.id}`,
        resourceId: t.id,
        kind: 'due' as const,
        title: t.title,
        at: t.due_at!,
        memberId: t.assigned_to,
      })),
    ...data.completions
      .filter((c) => !c.undone_at && tasks.has(c.task_id))
      .map((c) => ({
        id: `completed-${c.id || `${c.task_id}-${c.completed_at}`}`,
        resourceId: c.task_id,
        kind: 'completed' as const,
        title: tasks.get(c.task_id)!.title,
        at: c.completed_at,
        memberId: c.completed_by,
      })),
    ...data.appointments.map((a) => ({
      id: `appointment-${a.id}`,
      resourceId: a.id,
      kind: 'appointment' as const,
      title: a.title,
      at: a.starts_at,
      memberId: a.responsible_member,
    })),
  ]
    .filter((e) => Number.isFinite(new Date(e.at).getTime()))
    .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
}
