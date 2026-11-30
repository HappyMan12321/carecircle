import 'server-only';
import { database } from '@/lib/database/server';
import { AppError } from '@/lib/errors';
import { authSchema } from '@/lib/validation/schemas';
import { z } from 'zod';
import { invitationDestination } from '@/lib/auth-destination';
export async function authService(action: string, body: unknown, base: string) {
  const db = await database();
  if (action === 'register') {
    const input = authSchema.parse(body);
    const { data, error } = await db.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        data: {
          display_name: input.display_name || 'Circle member',
          ...(input.next ? { pending_invitation: input.next } : {}),
        },
        emailRedirectTo: `${base}/auth/callback`,
      },
    });
    if (error)
      throw new AppError(
        'AUTH_ERROR',
        'Registration could not be completed. Try signing in or resetting your password.',
        400,
      );
    if (data?.session) {
      return { signed_in: true, next: input.next || '/dashboard' };
    }
    return {
      signed_in: false,
      message: 'Check your email to verify your account before signing in.',
    };
  }
  if (action === 'resend') {
    const { email } = z
      .object({ email: z.email().max(254) })
      .strict()
      .parse(body);
    const { error } = await db.auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: `${base}/auth/callback` },
    });
    if (error)
      throw new AppError(
        'AUTH_ERROR',
        'Please wait a minute before requesting another confirmation email.',
        429,
      );
    return {
      message:
        'If confirmation is needed, a new email has been sent. Check your inbox and Junk folder.',
    };
  }
  if (action === 'login') {
    const input = z
      .object({ email: z.email(), password: z.string().min(1).max(128) })
      .strict()
      .parse(body);
    const { data, error } = await db.auth.signInWithPassword(input);
    if (error)
      throw new AppError(
        'AUTH_ERROR',
        'Sign in failed. Check your credentials and email verification.',
        401,
      );
    let next: string | null = null;
    const pending = invitationDestination(data.user?.user_metadata.pending_invitation);
    if (pending) {
      try {
        const { data: invitation, error: invitationError } = await db.rpc('inspect_invitation', {
          p_token: pending.split('/')[2],
        });
        if (!invitationError && invitation?.valid) next = pending;
        else if (!invitationError) await db.auth.updateUser({ data: { pending_invitation: null } });
      } catch {
        // Sign-in succeeded; an unavailable invitation must not prevent opening the dashboard.
      }
    }
    return { signed_in: true, next };
  }
  if (action === 'logout') {
    const { error } = await db.auth.signOut();
    if (error) throw new AppError('AUTH_ERROR', 'Sign out failed. Please retry.', 400);
    return { signed_out: true };
  }
  if (action === 'reset') {
    const { email } = z.object({ email: z.email() }).strict().parse(body);
    const { error } = await db.auth.resetPasswordForEmail(email, {
      redirectTo: `${base}/auth/callback?next=/reset-password`,
    });
    if (error)
      throw new AppError(
        'AUTH_ERROR',
        'Password reset is temporarily unavailable. Please retry.',
        503,
      );
    return { message: 'If an account exists, a reset link has been sent.' };
  }
  if (action === 'password') {
    const {
      data: { user },
    } = await db.auth.getUser();
    if (!user)
      throw new AppError('UNAUTHENTICATED', 'Open the password-reset link in your email.', 401);
    const { password } = z
      .object({ password: z.string().min(10).max(128) })
      .strict()
      .parse(body);
    const { error } = await db.auth.updateUser({ password });
    if (error)
      throw new AppError(
        'AUTH_ERROR',
        'Password could not be updated. Request a new reset link.',
        400,
      );
    return { message: 'Password updated. You can continue to your dashboard.' };
  }
  throw new AppError('NOT_FOUND', 'Endpoint not found.', 404);
}
