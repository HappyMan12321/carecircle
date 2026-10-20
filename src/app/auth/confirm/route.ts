import { NextRequest, NextResponse } from 'next/server';
import { database } from '@/lib/database/server';
import { invitationDestination } from '@/lib/auth-destination';
export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token_hash'),
    type = req.nextUrl.searchParams.get('type');
  if (token && (type === 'email' || type === 'recovery')) {
    try {
      const db = await database();
      const { data, error } = await db.auth.verifyOtp({ token_hash: token, type });
      if (!error)
        return NextResponse.redirect(
          new URL(
            type === 'recovery'
              ? '/reset-password'
              : invitationDestination(data.user?.user_metadata.pending_invitation) || '/dashboard',
            req.url,
          ),
        );
    } catch {
      /* Safe failure without leaking token details. */
    }
  }
  return NextResponse.redirect(new URL('/login?error=verification', req.url));
}
