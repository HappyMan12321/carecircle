import { NextRequest } from 'next/server';
import { service } from '@/services/care-service';
import { ok, fail, AppError } from '@/lib/errors';
export const dynamic = 'force-dynamic';
async function handler(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  try {
    const mutating = !['GET', 'HEAD'].includes(request.method);
    if (mutating) {
      const origin = request.headers.get('origin');
      if (
        origin &&
        origin !== new URL(request.url).origin &&
        origin !== process.env.NEXT_PUBLIC_APP_URL
      )
        throw new AppError('FORBIDDEN', 'Request origin is not allowed.', 403);
      if (Number(request.headers.get('content-length') || 0) > 16384)
        throw new AppError('PAYLOAD_TOO_LARGE', 'The request is too large.', 413);
    }
    let body: unknown = {};
    if (mutating && request.method !== 'DELETE') {
      try {
        const raw = await request.text();
        if (raw.length > 16384)
          throw new AppError('PAYLOAD_TOO_LARGE', 'The request is too large.', 413);
        body = raw ? JSON.parse(raw) : {};
      } catch (e) {
        if (e instanceof AppError) throw e;
        throw new AppError('INVALID_JSON', 'Send a valid JSON request.');
      }
    }
    const { path } = await context.params;
    const data = await service(request.method, path, body, request.nextUrl.searchParams);
    return ok(data, request.method === 'POST' && path.length === 1 ? 201 : 200);
  } catch (error) {
    return fail(error);
  }
}
export { handler as GET, handler as POST, handler as PATCH, handler as DELETE };
