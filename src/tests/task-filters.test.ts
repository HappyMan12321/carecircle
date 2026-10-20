import { describe, expect, it } from 'vitest';
import { demoData, DEMO_USER } from '@/features/circles/demo';
import { matchesTaskFilter, taskFilter, workspaceView } from '@/features/circles/filters';

describe('responsibility filters', () => {
  const now = new Date(2026, 9, 19, 12);
  const task = {
    ...demoData().tasks[0],
    due_at: new Date(2026, 9, 19, 10).toISOString(),
    assigned_to: DEMO_USER,
  };
  it('uses local calendar dates and excludes completed or cancelled tasks from today and overdue', () => {
    expect(matchesTaskFilter(task, 'today', DEMO_USER, now)).toBe(true);
    expect(matchesTaskFilter(task, 'overdue', DEMO_USER, now)).toBe(true);
    expect(matchesTaskFilter({ ...task, status: 'completed' }, 'today', DEMO_USER, now)).toBe(
      false,
    );
    expect(matchesTaskFilter({ ...task, status: 'cancelled' }, 'overdue', DEMO_USER, now)).toBe(
      false,
    );
    expect(matchesTaskFilter({ ...task, due_at: null }, 'today', DEMO_USER, now)).toBe(false);
  });
  it('separates my responsibilities, unassigned tasks and completed tasks', () => {
    expect(matchesTaskFilter(task, 'mine', DEMO_USER, now)).toBe(true);
    expect(matchesTaskFilter(task, 'mine', 'someone-else', now)).toBe(false);
    expect(
      matchesTaskFilter(
        { ...task, assigned_to: null, status: 'unassigned' },
        'unassigned',
        DEMO_USER,
        now,
      ),
    ).toBe(true);
    expect(matchesTaskFilter({ ...task, status: 'completed' }, 'completed', DEMO_USER, now)).toBe(
      true,
    );
  });
  it('falls back safely for unsupported URL values', () => {
    expect(taskFilter(['today'])).toBe('active');
    expect(taskFilter('today')).toBe('today');
    expect(workspaceView('nonsense')).toBe('overview');
    expect(workspaceView('appointments')).toBe('appointments');
  });
});
