import { describe, it, expect } from 'vitest';
import {
  detectGaps,
  workload,
  overdue,
  weekBounds,
  fallbackSummary,
} from '@/features/summaries/rules';
import {
  taskSchema,
  appointmentSchema,
  taskPatchSchema,
  circleSchema,
} from '@/lib/validation/schemas';
import { canEditTask, canClaim } from '@/features/auth/permissions';
import type { Task, Appointment, Member } from '@/types/domain';
const now = new Date('2026-10-18T12:00:00Z'),
  uid = '10000000-0000-4000-8000-000000000001';
const task = (v: Partial<Task> = {}): Task => ({
  id: '30000000-0000-4000-8000-000000000001',
  circle_id: uid,
  title: 'Grocery delivery',
  description: '',
  created_by: uid,
  assigned_to: uid,
  due_at: '2026-10-18T10:00:00Z',
  priority: 'normal',
  status: 'open',
  category: 'Errands',
  recurrence: 'none',
  help_requested: false,
  acknowledged_at: now.toISOString(),
  completed_at: null,
  created_at: '2026-10-12T12:00:00Z',
  updated_at: now.toISOString(),
  ...v,
});
const appt = (v: Partial<Appointment> = {}): Appointment => ({
  id: '40000000-0000-4000-8000-000000000001',
  circle_id: uid,
  title: 'Community visit',
  description: '',
  starts_at: '2026-10-19T10:00:00Z',
  location: '',
  responsible_member: null,
  transportation_status: 'needed_unassigned',
  transportation_provider: null,
  preparation_notes: '',
  follow_up_notes: '',
  acknowledged_at: null,
  created_at: now.toISOString(),
  updated_at: now.toISOString(),
  ...v,
});
describe('responsibility gaps', () => {
  it('detects overdue, unassigned, help, missing acknowledgment and recurrence separately', () => {
    expect(
      detectGaps(
        [task({ assigned_to: null, recurrence: 'daily', help_requested: true })],
        [],
        [],
        now,
      ).map((g) => g.kind),
    ).toEqual(expect.arrayContaining(['overdue', 'unassigned', 'help', 'recurring_missed']));
    expect(
      detectGaps([task({ due_at: null, acknowledged_at: null })], [], [], now).map((g) => g.kind),
    ).toEqual(['unacknowledged']);
  });
  it('ignores completed and cancelled tasks', () => {
    expect(
      detectGaps([task({ status: 'completed' }), task({ status: 'cancelled' })], [], [], now),
    ).toEqual([]);
  });
  it('only flags unprovided rides in the next seven days', () => {
    expect(detectGaps([], [appt()], [], now)[0].kind).toBe('transportation');
    expect(
      detectGaps(
        [],
        [
          appt({ transportation_status: 'arranged', transportation_provider: uid }),
          appt({ starts_at: '2027-01-01T12:00:00Z' }),
          appt({ starts_at: '2026-10-17T12:00:00Z' }),
        ],
        [],
        now,
      ),
    ).toEqual([]);
  });
  it('removes acknowledged responsibility and ride gaps', () => {
    expect(
      detectGaps(
        [],
        [
          appt({
            responsible_member: uid,
            transportation_status: 'arranged',
            transportation_provider: uid,
            acknowledged_at: now.toISOString(),
          }),
        ],
        [],
        now,
      ),
    ).toEqual([]);
  });
  it('uses timestamps, including offsets and exact boundaries', () => {
    expect(overdue(task({ due_at: '2026-10-18T05:00:00-07:00' }), now)).toBe(false);
    expect(overdue(task({ due_at: '2026-10-18T04:59:59-07:00' }), now)).toBe(true);
    expect(overdue(task({ due_at: null }), now)).toBe(false);
  });
});
describe('workload', () => {
  it('uses local Monday to exclusive local Monday', () => {
    expect(weekBounds(now)).toEqual({
      start: new Date(2026, 9, 12),
      end: new Date(2026, 9, 19),
    });
  });
  it('counts persisted completions, open assignments and appointment responsibilities once', () => {
    const members: Member[] = [
      { user_id: uid, role: 'owner', profiles: { display_name: 'Test Owner' } },
    ];
    const w = workload(
      [task(), task({ id: 'other', assigned_to: null })],
      [
        appt({
          starts_at: now.toISOString(),
          responsible_member: uid,
          transportation_provider: uid,
        }),
      ],
      members,
      [
        {
          task_id: 'old',
          completed_by: uid,
          completed_at: now.toISOString(),
          occurrence_due_at: null,
        },
      ],
      now,
    );
    expect(w.unassigned).toBe(1);
    expect(w.members[0]).toMatchObject({ assigned: 1, completed: 1, overdue: 1, appointments: 1 });
  });
});
describe('validation and permissions', () => {
  it('rejects mass assignment and missing recurring deadlines', () => {
    expect(taskSchema.safeParse({ title: 'x', circle_id: uid }).success).toBe(false);
    expect(taskSchema.safeParse({ title: 'x', recurrence: 'daily' }).success).toBe(false);
    expect(taskPatchSchema.safeParse({ created_by: uid }).success).toBe(false);
  });
  it('requires arranged rides to have a provider', () => {
    expect(
      appointmentSchema.safeParse({
        title: 'Visit',
        starts_at: now.toISOString(),
        transportation_status: 'arranged',
      }).success,
    ).toBe(false);
  });
  it('enforces length and UUID boundaries', () => {
    expect(circleSchema.safeParse({ name: ' ', preferred_name: 'Name' }).success).toBe(false);
    expect(taskSchema.safeParse({ title: 'Task', assigned_to: 'someone' }).success).toBe(false);
  });
  it('members edit own tasks and owners manage circle tasks', () => {
    expect(canEditTask('member', 'other', task())).toBe(false);
    expect(canEditTask('member', uid, task())).toBe(true);
    expect(canEditTask('owner', 'other', task())).toBe(true);
    expect(canClaim(uid, task({ assigned_to: null }))).toBe(true);
    expect(canClaim(uid, task())).toBe(false);
  });
});
it('fallback reports facts separately and never mutates inputs', () => {
  const tasks = [task()];
  const before = JSON.stringify(tasks);
  const s = fallbackSummary(tasks, [appt()], [], now);
  expect(s.facts).toContain('1 overdue');
  expect(s.facts).toContain('1 upcoming appointments still need a ride');
  expect(s.suggestions).toContain('Consider');
  expect(s.source).toBe('deterministic');
  expect(JSON.stringify(tasks)).toBe(before);
});

it('excludes undone completions from workload and daily summaries', () => {
  const completions = [
    {
      task_id: task().id,
      completed_by: uid,
      completed_at: now.toISOString(),
      occurrence_due_at: task().due_at,
      undone_at: now.toISOString(),
    },
  ];
  expect(
    workload(
      [task()],
      [],
      [{ user_id: uid, role: 'owner', profiles: { display_name: 'Test' } }],
      completions,
      now,
    ).members[0].completed,
  ).toBe(0);
  expect(fallbackSummary([task()], [], completions, now).facts).toContain(
    '0 responsibilities completed today',
  );
});

it('uses the viewer time zone to count completions near midnight', () => {
  const result = fallbackSummary(
    [],
    [],
    [
      {
        task_id: 'example',
        completed_by: uid,
        completed_at: '2026-10-20T01:00:00Z',
        occurrence_due_at: null,
      },
    ],
    new Date('2026-10-20T06:00:00Z'),
    'America/Los_Angeles',
  );
  expect(result.facts).toContain('1 responsibility completed today');
  const next = fallbackSummary(
    [],
    [],
    [
      {
        task_id: 'example',
        completed_by: uid,
        completed_at: '2026-10-20T01:00:00Z',
        occurrence_due_at: null,
      },
    ],
    new Date('2026-10-20T08:00:00Z'),
    'America/Los_Angeles',
  );
  expect(next.facts).toContain('0 responsibilities completed today');
});
