import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({
  signedIn: true,
  role: 'owner',
  completion: true,
  from: vi.fn(),
  download: vi.fn(),
  list: vi.fn(),
  remove: vi.fn(),
  upload: vi.fn(),
}));
vi.mock('@/lib/database/server', () => ({
  requireUser: async () => {
    if (!mocks.signedIn) {
      const { AppError } = await import('@/lib/errors');
      throw new AppError('UNAUTHENTICATED', 'Please sign in.', 401);
    }
    return {
      user: { id: '10000000-0000-4000-8000-000000000002' },
      db: {
        from: mocks.from,
        storage: {
          from: () => ({
            download: mocks.download,
            list: mocks.list,
            remove: mocks.remove,
            upload: mocks.upload,
          }),
        },
      },
    };
  },
}));
import {
  GET,
  DELETE,
} from '@/app/api/circles/[circleId]/tasks/[taskId]/completions/[completionId]/files/route';
const circleId = '20000000-0000-4000-8000-000000000001',
  taskId = '30000000-0000-4000-8000-000000000001',
  completionId = '40000000-0000-4000-8000-000000000001';
const context = { params: Promise.resolve({ circleId, taskId, completionId }) },
  prefix = `${circleId}/${taskId}/${completionId}`,
  name = '50000000-0000-4000-8000-000000000001_receipt.pdf';
beforeEach(() => {
  vi.clearAllMocks();
  mocks.signedIn = true;
  mocks.role = 'owner';
  mocks.completion = true;
  mocks.from.mockImplementation((table) => {
    const result =
      table === 'task_completion_records'
        ? { data: mocks.completion ? { id: completionId } : null, error: null }
        : table === 'circle_members'
          ? { data: { role: mocks.role }, error: null }
          : { data: { assigned_to: '10000000-0000-4000-8000-000000000002' }, error: null };
    return {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue(result),
      single: vi.fn().mockResolvedValue(result),
    };
  });
  mocks.remove.mockResolvedValue({ data: [{ name: `${prefix}/${name}` }], error: null });
  mocks.download.mockResolvedValue({
    data: new Blob(['%PDF-1.4 fictional'], { type: 'application/pdf' }),
    error: null,
  });
});
describe('private attachment previews and owner removal', () => {
  it('requires sign-in for previews and removal', async () => {
    mocks.signedIn = false;
    expect(
      (await GET(new Request(`http://localhost/files?name=${name}&preview=1`), context)).status,
    ).toBe(401);
    expect(
      (
        await DELETE(
          new Request(`http://localhost/files?name=${name}`, { method: 'DELETE' }),
          context,
        )
      ).status,
    ).toBe(401);
    expect(mocks.remove).not.toHaveBeenCalled();
    expect(mocks.download).not.toHaveBeenCalled();
  });
  it('denies removal by an assigned member, even the original uploader', async () => {
    mocks.role = 'member';
    const response = await DELETE(
      new Request(`http://localhost/files?name=${name}`, { method: 'DELETE' }),
      context,
    );
    expect(response.status).toBe(403);
    expect(mocks.remove).not.toHaveBeenCalled();
  });
  it('binds owner removal to the current circle, task and completion', async () => {
    const response = await DELETE(
      new Request(`http://localhost/files?name=${name}`, { method: 'DELETE' }),
      context,
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ data: { removed: true } });
    expect(mocks.remove).toHaveBeenCalledWith([`${prefix}/${name}`]);
  });
  it('denies unavailable completions and path traversal', async () => {
    mocks.completion = false;
    expect(
      (
        await DELETE(
          new Request(`http://localhost/files?name=${name}`, { method: 'DELETE' }),
          context,
        )
      ).status,
    ).toBe(404);
    mocks.completion = true;
    expect(
      (
        await DELETE(
          new Request('http://localhost/files?name=../other.pdf', { method: 'DELETE' }),
          context,
        )
      ).status,
    ).toBe(404);
    expect(mocks.remove).not.toHaveBeenCalled();
  });
  it('rejects cross-origin removal before accessing any private data', async () => {
    expect(
      (
        await DELETE(
          new Request(`http://localhost/files?name=${name}`, {
            method: 'DELETE',
            headers: { origin: 'https://evil.example' },
          }),
          context,
        )
      ).status,
    ).toBe(403);
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it('does not report removal when storage deleted no object', async () => {
    mocks.remove.mockResolvedValue({ data: [], error: null });
    expect(
      (
        await DELETE(
          new Request(`http://localhost/files?name=${name}`, { method: 'DELETE' }),
          context,
        )
      ).status,
    ).toBe(409);
  });
  for (const [extension, mime] of [
    ['pdf', 'application/pdf'],
    ['png', 'image/png'],
    ['txt', 'text/plain'],
  ])
    it(`serves a private, typed ${extension} preview while downloads remain attachments`, async () => {
      mocks.role = 'member';
      const filename = name.replace('.pdf', `.${extension}`);
      const preview = await GET(
        new Request(`http://localhost/files?name=${filename}&preview=1`),
        context,
      );
      expect(preview.status).toBe(200);
      expect(preview.headers.get('content-type')).toBe(mime);
      expect(preview.headers.get('content-disposition')).toContain('inline;');
      expect(preview.headers.get('cache-control')).toBe('private, no-store');
      expect(preview.headers.get('x-content-type-options')).toBe('nosniff');
      const download = await GET(new Request(`http://localhost/files?name=${filename}`), context);
      expect(download.headers.get('content-type')).toBe('application/octet-stream');
      expect(download.headers.get('content-disposition')).toContain('attachment;');
    });
});
