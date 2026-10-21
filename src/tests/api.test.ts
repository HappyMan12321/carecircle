import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
const auth = vi.hoisted(() => ({ getUser: vi.fn(), from: vi.fn() }));
vi.mock('@/lib/database/server', () => ({
  requireUser: async () => {
    const {
      data: { user },
    } = await auth.getUser();
    if (!user) {
      const { AppError } = await import('@/lib/errors');
      throw new AppError('UNAUTHENTICATED', 'Please sign in to continue.', 401);
    }
    return { db: auth, user };
  },
}));
import { GET, POST, PATCH, DELETE } from '@/app/api/[...path]/route';
import {
  GET as fileGet,
  POST as filePost,
} from '@/app/api/circles/[circleId]/tasks/[taskId]/completions/[completionId]/files/route';
beforeEach(() => vi.clearAllMocks());
describe('API boundary', () => {
  it('rejects unauthenticated requests with the consistent envelope', async () => {
    auth.getUser.mockResolvedValue({ data: { user: null } });
    const r = await GET(new NextRequest('http://localhost/api/circles'), {
      params: Promise.resolve({ path: ['circles'] }),
    });
    expect(r.status).toBe(401);
    expect(await r.json()).toMatchObject({ data: null, error: { code: 'UNAUTHENTICATED' } });
  });
  it('rejects invalid circle ids before database access', async () => {
    auth.getUser.mockResolvedValue({ data: { user: { id: 'owner' } } });
    const r = await GET(new NextRequest('http://localhost/api/circles/bad'), {
      params: Promise.resolve({ path: ['circles', 'bad'] }),
    });
    expect(r.status).toBe(422);
    expect(auth.from).not.toHaveBeenCalled();
  });
  it('rejects foreign-origin mutations', async () => {
    const r = await POST(
      new NextRequest('http://localhost/api/circles', {
        method: 'POST',
        headers: { origin: 'https://evil.example' },
        body: '{}',
      }),
      { params: Promise.resolve({ path: ['circles'] }) },
    );
    expect(r.status).toBe(403);
    expect(auth.getUser).not.toHaveBeenCalled();
  });
  it('rejects malformed JSON', async () => {
    const r = await POST(
      new NextRequest('http://localhost/api/circles', { method: 'POST', body: '{' }),
      { params: Promise.resolve({ path: ['circles'] }) },
    );
    expect(r.status).toBe(400);
  });
  it('uses a neutral unavailable response for a nonmember circle', async () => {
    auth.getUser.mockResolvedValue({ data: { user: { id: 'owner' } } });
    const chain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    };
    auth.from.mockReturnValue(chain);
    const r = await GET(
      new NextRequest('http://localhost/api/circles/20000000-0000-4000-8000-000000000001'),
      { params: Promise.resolve({ path: ['circles', '20000000-0000-4000-8000-000000000001'] }) },
    );
    expect(r.status).toBe(404);
    expect(await r.json()).toMatchObject({ data: null, error: { code: 'NOT_FOUND' } });
  });
});

it('attachment endpoints require sign-in and reject foreign-origin uploads', async () => {
  auth.getUser.mockResolvedValue({ data: { user: null } });
  const context = {
    params: Promise.resolve({
      circleId: '20000000-0000-4000-8000-000000000001',
      taskId: '30000000-0000-4000-8000-000000000001',
      completionId: '40000000-0000-4000-8000-000000000001',
    }),
  };
  expect((await fileGet(new Request('http://localhost/api/files'), context)).status).toBe(401);
  auth.getUser.mockClear();
  expect(
    (
      await filePost(
        new Request('http://localhost/api/files', {
          method: 'POST',
          headers: { origin: 'https://evil.example' },
        }),
        context,
      )
    ).status,
  ).toBe(403);
  expect(auth.getUser).not.toHaveBeenCalled();
});

for (const raced of [false, true])
  it(`rejects a ${raced ? 'concurrent' : 'stale'} task edit without overwriting it`, async () => {
    auth.getUser.mockResolvedValue({ data: { user: { id: 'owner' } } });
    const current = '2026-10-20T10:00:00.000Z';
    const member = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: { role: 'owner' }, error: null }),
    };
    const task = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      update: vi.fn().mockReturnThis(),
      maybeSingle: vi
        .fn()
        .mockResolvedValueOnce({
          data: { id: '30000000-0000-4000-8000-000000000001', updated_at: current },
          error: null,
        })
        .mockResolvedValueOnce({ data: null, error: null }),
    };
    auth.from.mockImplementation((table) => (table === 'circle_members' ? member : task));
    const r = await PATCH(
      new NextRequest('http://localhost/api/circles/tasks', {
        method: 'PATCH',
        body: JSON.stringify({
          title: 'Review change',
          expected_updated_at: raced ? current : '2026-10-19T10:00:00.000Z',
        }),
      }),
      {
        params: Promise.resolve({
          path: [
            'circles',
            '20000000-0000-4000-8000-000000000001',
            'tasks',
            '30000000-0000-4000-8000-000000000001',
          ],
        }),
      },
    );
    expect(r.status).toBe(409);
    if (raced) expect(task.eq).toHaveBeenCalledWith('updated_at', current);
    else expect(task.update).not.toHaveBeenCalled();
  });

it('paginates activity by timestamp and id and rejects incomplete cursors', async () => {
  auth.getUser.mockResolvedValue({ data: { user: { id: 'owner' } } });
  const member = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: { role: 'owner' }, error: null }),
  };
  const events = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    or: vi.fn().mockReturnThis(),
    limit: vi.fn().mockResolvedValue({
      data: Array.from({ length: 101 }, (_, i) => ({ id: String(i) })),
      error: null,
    }),
  };
  auth.from.mockImplementation((table) => (table === 'circle_members' ? member : events));
  const path = ['circles', '20000000-0000-4000-8000-000000000001', 'activity'];
  const before = '2026-10-20T10:00:00.000Z',
    id = '30000000-0000-4000-8000-000000000001';
  const r = await GET(
    new NextRequest(
      `http://localhost/api/activity?before=${encodeURIComponent(before)}&before_id=${id}`,
    ),
    { params: Promise.resolve({ path }) },
  );
  const payload = await r.json();
  expect(payload.data.items).toHaveLength(100);
  expect(payload.data.hasMore).toBe(true);
  expect(events.or).toHaveBeenCalledWith(
    `created_at.lt.${before},and(created_at.eq.${before},id.lt.${id})`,
  );
  events.limit.mockClear();
  const invalid = await GET(
    new NextRequest(`http://localhost/api/activity?before=${encodeURIComponent(before)}`),
    { params: Promise.resolve({ path }) },
  );
  expect(invalid.status).toBe(422);
  expect(events.limit).not.toHaveBeenCalled();
});

for (const [role, removed, expected] of [
  ['member', true, 403],
  ['owner', true, 200],
  ['owner', false, 404],
] as const)
  it(`task deletion by ${role} with removal=${removed} returns ${expected}`, async () => {
    auth.getUser.mockResolvedValue({ data: { user: { id: 'owner' } } });
    const membership = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: { role }, error: null }),
    };
    const removal = {
      eq: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: removed ? { id: '30000000-0000-4000-8000-000000000001' } : null,
        error: null,
      }),
    };
    const task = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { id: '30000000-0000-4000-8000-000000000001', assigned_to: 'owner' },
        error: null,
      }),
      delete: vi.fn().mockReturnValue(removal),
    };
    auth.from.mockImplementation((table) => (table === 'circle_members' ? membership : task));
    const r = await DELETE(
      new NextRequest('http://localhost/api/circles/tasks', { method: 'DELETE' }),
      {
        params: Promise.resolve({
          path: [
            'circles',
            '20000000-0000-4000-8000-000000000001',
            'tasks',
            '30000000-0000-4000-8000-000000000001',
          ],
        }),
      },
    );
    expect(r.status).toBe(expected);
    if (role === 'member') expect(task.delete).not.toHaveBeenCalled();
    else {
      expect(removal.eq).toHaveBeenCalledWith('circle_id', '20000000-0000-4000-8000-000000000001');
      expect(removal.eq).toHaveBeenCalledWith('id', '30000000-0000-4000-8000-000000000001');
    }
    if (expected === 200) expect(await r.json()).toMatchObject({ data: { deleted: true } });
  });
