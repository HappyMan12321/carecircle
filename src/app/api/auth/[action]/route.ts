import { NextRequest } from 'next/server';
import { ok, fail, AppError } from '@/lib/errors';
import { authService } from '@/services/auth-service';
export async function POST(req: NextRequest, { params }: { params: Promise<{ action: string }> }) {
  try {
    const origin = req.headers.get('origin');
    if (origin && origin !== new URL(req.url).origin && origin !== process.env.NEXT_PUBLIC_APP_URL)
      throw new AppError('FORBIDDEN', 'Request origin is not allowed.', 403);
    const { action } = await params;
    const base = process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;
    if (Number(req.headers.get('content-length') || 0) > 16384)
      throw new AppError('PAYLOAD_TOO_LARGE', 'The request is too large.', 413);
    const raw = await req.text();
    if (raw.length > 16384)
      throw new AppError('PAYLOAD_TOO_LARGE', 'The request is too large.', 413);
    let body: unknown;
    try {
      body = JSON.parse(raw || '{}');
    } catch {
      throw new AppError('INVALID_JSON', 'Send valid JSON.');
    }

    return ok(await authService(action, body, base));
  } catch (e) {
    return fail(e);
  }
}
