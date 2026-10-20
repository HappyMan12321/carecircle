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
import { GET, POST } from '@/app/api/[...path]/route';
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
