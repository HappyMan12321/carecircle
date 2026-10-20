import { describe, it, expect } from 'vitest';
import { calendarDate, calendarEvents, dayKey, monthDays } from '@/features/circles/calendar';
import { demoData } from '@/features/circles/demo';
describe('circle calendar', () => {
  it('validates real local dates and keeps a stable noon through DST/month boundaries', () => {
    const fallback = new Date(2026, 9, 20, 12);
    expect(dayKey(calendarDate('2026-02-31', fallback))).toBe('2026-10-20');
    expect(dayKey(calendarDate('2028-02-29', fallback))).toBe('2028-02-29');
    expect(dayKey(calendarDate('https://evil.example', fallback))).toBe('2026-10-20');
    const days = monthDays(new Date(2026, 10, 1, 12));
    expect(days).toHaveLength(42);
    expect(new Set(days.map(dayKey)).size).toBe(42);
    expect(days.every((d) => d.getHours() === 12)).toBe(true);
    expect(days[0].getDay()).toBe(0);
  });
  it('puts completed tasks on completion day and upcoming recurring tasks on their next due day', () => {
    const data = demoData();
    const task = data.tasks[0];
    task.status = 'open';
    task.recurrence = 'daily';
    task.due_at = new Date(2026, 9, 22, 12).toISOString();
    data.completions = [
      {
        id: 'record',
        task_id: task.id,
        completed_by: data.members[0].user_id,
        completed_at: new Date(2026, 9, 20, 15).toISOString(),
        occurrence_due_at: new Date(2026, 9, 21, 12).toISOString(),
      },
    ];
    const events = calendarEvents(data).filter((e) => e.resourceId === task.id);
    expect(events.map((e) => [e.kind, dayKey(e.at)])).toEqual([
      ['completed', '2026-10-20'],
      ['due', '2026-10-22'],
    ]);
    data.completions[0].undone_at = new Date().toISOString();
    expect(
      calendarEvents(data)
        .filter((e) => e.resourceId === task.id)
        .map((e) => e.kind),
    ).toEqual(['due']);
  });
  it('excludes cancelled and undated tasks, includes all scheduled appointments, and links original resources', () => {
    const data = demoData();
    data.tasks.forEach((t) => {
      t.status = 'cancelled';
    });
    data.completions = [];
    expect(calendarEvents(data).every((e) => e.kind === 'appointment')).toBe(true);
    expect(calendarEvents(data).map((e) => e.resourceId)).toEqual(
      data.appointments.map((a) => a.id),
    );
    data.tasks[0].status = 'open';
    data.tasks[0].due_at = null;
    expect(calendarEvents(data).some((e) => e.resourceId === data.tasks[0].id)).toBe(false);
  });
});
