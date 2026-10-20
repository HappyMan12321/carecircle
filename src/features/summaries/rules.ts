import type { Appointment, Completion, Gap, Member, Task } from '@/types/domain';
export const active = (t: Task) => !['completed', 'cancelled'].includes(t.status);
export const overdue = (t: Task, now = new Date()) =>
  active(t) && !!t.due_at && new Date(t.due_at).getTime() < now.getTime();
export function weekBounds(now: Date) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  return { start, end };
}
export function detectGaps(
  tasks: Task[],
  appointments: Appointment[],
  completions: Completion[] = [],
  now = new Date(),
): Gap[] {
  completions = completions.filter((c) => !c.undone_at);
  const gaps: Gap[] = [];
  for (const t of tasks.filter(active)) {
    const add = (kind: Gap['kind'], detail: string, severity: Gap['severity'] = 'attention') =>
      gaps.push({
        id: `${kind}-${t.id}`,
        resourceId: t.id,
        kind,
        title: t.title,
        detail,
        severity,
        resource: 'task',
      });
    if (overdue(t, now)) add('overdue', 'The due time has passed.', 'urgent');
    if (t.due_at && !t.assigned_to) add('unassigned', 'This responsibility still needs an owner.');
    if (t.help_requested || t.status === 'needs_help')
      add('help', 'A circle member has asked for a hand.', 'urgent');
    if (t.assigned_to && !t.acknowledged_at)
      add('unacknowledged', 'Waiting for the assigned member to acknowledge.');
    if (
      t.recurrence !== 'none' &&
      overdue(t, now) &&
      !completions.some((c) => c.task_id === t.id && c.occurrence_due_at === t.due_at)
    )
      add('recurring_missed', 'No completion was recorded for this occurrence.', 'urgent');
  }
  for (const a of appointments) {
    const start = new Date(a.starts_at).getTime();
    if (start >= now.getTime() && start <= now.getTime() + 7 * 86400000) {
      if (a.transportation_status === 'needed_unassigned' && !a.transportation_provider)
        gaps.push({
          id: `transportation-${a.id}`,
          resourceId: a.id,
          kind: 'transportation',
          title: a.title,
          detail: 'A ride is still needed for this appointment.',
          severity: 'attention',
          resource: 'appointment',
        });
      if (a.responsible_member && !a.acknowledged_at)
        gaps.push({
          id: `unacknowledged-${a.id}`,
          resourceId: a.id,
          kind: 'unacknowledged',
          title: a.title,
          detail: 'Appointment responsibility is awaiting acknowledgment.',
          severity: 'attention',
          resource: 'appointment',
        });
    }
  }
  return gaps.sort((a, b) => Number(b.severity === 'urgent') - Number(a.severity === 'urgent'));
}
export function workload(
  tasks: Task[],
  appointments: Appointment[],
  members: Member[],
  completions: Completion[],
  now = new Date(),
) {
  completions = completions.filter((c) => !c.undone_at);
  const { start, end } = weekBounds(now);
  const within = (v: string | null) => !!v && new Date(v) >= start && new Date(v) < end;
  const weekTasks = tasks.filter(
    (t) => t.status !== 'cancelled' && (within(t.due_at) || (!t.due_at && within(t.created_at))),
  );
  return {
    unassigned: weekTasks.filter((t) => !t.assigned_to && active(t)).length,
    start: start.toISOString(),
    end: end.toISOString(),
    members: members.map((m) => ({
      id: m.user_id,
      name: m.profiles.display_name,
      assigned: weekTasks.filter((t) => t.assigned_to === m.user_id).length,
      completed: completions.filter((c) => c.completed_by === m.user_id && within(c.completed_at))
        .length,
      overdue: weekTasks.filter((t) => t.assigned_to === m.user_id && overdue(t, now)).length,
      appointments: appointments.filter(
        (a) =>
          (a.responsible_member === m.user_id || a.transportation_provider === m.user_id) &&
          within(a.starts_at),
      ).length,
    })),
  };
}
export function fallbackSummary(
  tasks: Task[],
  appointments: Appointment[],
  completions: Completion[],
  now = new Date(),
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
) {
  completions = completions.filter((c) => !c.undone_at);
  const gaps = detectGaps(tasks, appointments, completions, now);
  const localDay = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const today = localDay.format(now);
  const done = completions.filter(
    (c) => localDay.format(new Date(c.completed_at)) === today,
  ).length;
  const upcoming = tasks.filter((t) => active(t) && t.due_at && new Date(t.due_at) >= now).length;
  return {
    source: 'deterministic' as const,
    facts: `${done} ${done === 1 ? 'responsibility completed' : 'responsibilities completed'} today. ${upcoming} upcoming tasks. ${gaps.filter((g) => g.kind === 'overdue').length} overdue tasks. ${gaps.filter((g) => g.kind === 'unassigned').length} tasks with a deadline need an owner. ${gaps.filter((g) => g.kind === 'transportation').length} upcoming appointments still need a ride.`,
    suggestions: gaps.length
      ? 'Consider checking the needs-attention list with your circle.'
      : 'Your circle has no responsibility gaps right now.',
  };
}
