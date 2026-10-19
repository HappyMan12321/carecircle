import { NextRequest, NextResponse } from 'next/server';
import { database } from '@/lib/database/server';
export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code');
  const next =
    req.nextUrl.searchParams.get('next') === '/reset-password' ? '/reset-password' : '/dashboard';
  if (code) {
    try {
      const db = await database();
      const { error } = await db.auth.exchangeCodeForSession(code);
      if (!error) return NextResponse.redirect(new URL(next, req.url));
    } catch {
      /* Render safe failure on the sign-in page. */
    }
  }
  return NextResponse.redirect(new URL('/login?error=verification', req.url));
}
