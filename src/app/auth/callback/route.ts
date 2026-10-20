import { NextRequest, NextResponse } from 'next/server';
import { database } from '@/lib/database/server';
import { invitationDestination } from '@/lib/auth-destination';
export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code');
  const next =
    req.nextUrl.searchParams.get('next') === '/reset-password' ? '/reset-password' : '/dashboard';
  if (code) {
    try {
      const db = await database();
      const { data, error } = await db.auth.exchangeCodeForSession(code);
      if (!error)
        return NextResponse.redirect(
          new URL(
            next === '/reset-password'
              ? next
              : invitationDestination(data.user?.user_metadata.pending_invitation) || next,
            req.url,
          ),
        );
    } catch {
      /* Render safe failure on the sign-in page. */
    }
  }
  return NextResponse.redirect(new URL('/login?error=verification', req.url));
}
