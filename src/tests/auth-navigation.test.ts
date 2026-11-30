import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { authDestination, authLink, invitationDestination } from '@/lib/auth-destination';
import { authSchema } from '@/lib/validation/schemas';

const mocks = vi.hoisted(() => ({
  signUp: vi.fn(),
  resend: vi.fn(),
  signInWithPassword: vi.fn(),
  verifyOtp: vi.fn(),
  exchangeCodeForSession: vi.fn(),
  updateUser: vi.fn(),
  rpc: vi.fn(),
}));
vi.mock('@/lib/database/server', () => ({
  database: async () => ({ auth: mocks, rpc: mocks.rpc }),
  requireUser: async () => ({
    db: { auth: mocks, rpc: mocks.rpc },
    user: { id: 'owner', user_metadata: { pending_invitation: `/invitations/${'a'.repeat(64)}` } },
  }),
}));
import { authService } from '@/services/auth-service';
import { GET as confirm } from '@/app/auth/confirm/route';
import { GET as callback } from '@/app/auth/callback/route';
import { service } from '@/services/care-service';
const invitation = `/invitations/${'a'.repeat(64)}`;
const user = { user_metadata: { pending_invitation: invitation } };
beforeEach(() => {
  vi.resetAllMocks();
  mocks.rpc.mockResolvedValue({ data: { valid: true }, error: null });
  mocks.updateUser.mockResolvedValue({ error: null });
});

describe('safe authentication destinations', () => {
  it('preserves supported destinations and rejects external, encoded, and malformed paths', () => {
    expect(authDestination(invitation)).toBe(invitation);
    expect(authDestination('/circles/new')).toBe('/circles/new');
    expect(
      authDestination('/circles/20000000-0000-4000-8000-000000000001/tasks?filter=today'),
    ).toContain('filter=today');
    for (const unsafe of [
      'https://evil.example',
      '//evil.example',
      '/\\evil.example',
      '/%2f%2fevil.example',
      '/invitations/bad',
      `${invitation}?next=https://evil.example`,
      '/reset-password',
      null,
    ]) {
      expect(authDestination(unsafe)).toBe('/dashboard');
      expect(invitationDestination(unsafe)).toBeNull();
    }
    expect(authLink('register', invitation)).toBe(
      `/register?next=${encodeURIComponent(invitation)}`,
    );
  });
  it('stores only a strictly validated invitation hint at signup', async () => {
    mocks.signUp.mockResolvedValue({ data: { session: null }, error: null });
    await authService(
      'register',
      { email: 'fiction@example.invalid', password: 'fictional-password', next: invitation },
      'https://carecircle.example',
    );
    expect(mocks.signUp).toHaveBeenCalledWith(
      expect.objectContaining({
        options: {
          data: { display_name: 'Circle member', pending_invitation: invitation },
          emailRedirectTo: 'https://carecircle.example/auth/callback',
        },
      }),
    );
    expect(
      authSchema.safeParse({
        email: 'fiction@example.invalid',
        password: 'fictional-password',
        next: '//evil.example',
      }).success,
    ).toBe(false);
  });
  it('retains an invitation after signing in but does not trust an arbitrary metadata URL', async () => {
    mocks.signInWithPassword.mockResolvedValue({ data: { user }, error: null });
    expect(
      await authService(
        'login',
        { email: 'fiction@example.invalid', password: 'fictional-password' },
        'https://carecircle.example',
      ),
    ).toMatchObject({ next: invitation });
    mocks.signInWithPassword.mockResolvedValue({
      data: { user: { user_metadata: { pending_invitation: '//evil.example' } } },
      error: null,
    });
    expect(
      await authService(
        'login',
        { email: 'fiction@example.invalid', password: 'fictional-password' },
        'https://carecircle.example',
      ),
    ).toMatchObject({ next: null });
  });
  it('returns email confirmation to the invitation across browsers without a local cookie hint', async () => {
    mocks.verifyOtp.mockResolvedValue({ data: { user }, error: null });
    const response = await confirm(
      new NextRequest('https://carecircle.example/auth/confirm?token_hash=fictional&type=email'),
    );
    expect(response.headers.get('location')).toBe(`https://carecircle.example${invitation}`);
  });
  it('opens the dashboard after sign-in when a pending invitation has expired or is unavailable', async () => {
    mocks.signInWithPassword.mockResolvedValue({ data: { user }, error: null });
    mocks.rpc.mockResolvedValue({ data: { valid: false }, error: null });
    expect(
      await authService(
        'login',
        { email: 'fiction@example.invalid', password: 'fictional-password' },
        'https://carecircle.example',
      ),
    ).toMatchObject({ signed_in: true, next: null });
    expect(mocks.updateUser).toHaveBeenCalledWith({ data: { pending_invitation: null } });
    mocks.rpc.mockRejectedValue(new Error('Unavailable'));
    expect(
      await authService(
        'login',
        { email: 'fiction@example.invalid', password: 'fictional-password' },
        'https://carecircle.example',
      ),
    ).toMatchObject({ signed_in: true, next: null });
  });
  it('prioritizes password recovery over a pending invitation in both confirmation mechanisms', async () => {
    mocks.verifyOtp.mockResolvedValue({ data: { user }, error: null });
    mocks.exchangeCodeForSession.mockResolvedValue({ data: { user }, error: null });
    const hash = await confirm(
      new NextRequest('https://carecircle.example/auth/confirm?token_hash=fictional&type=recovery'),
    );
    const pkce = await callback(
      new NextRequest(
        'https://carecircle.example/auth/callback?code=fictional&next=/reset-password',
      ),
    );
    expect(hash.headers.get('location')).toBe('https://carecircle.example/reset-password');
    expect(pkce.headers.get('location')).toBe('https://carecircle.example/reset-password');
  });
  it('ignores a malicious metadata destination after verification', async () => {
    mocks.verifyOtp.mockResolvedValue({
      data: { user: { user_metadata: { pending_invitation: 'https://evil.example' } } },
      error: null,
    });
    const response = await confirm(
      new NextRequest('https://carecircle.example/auth/confirm?token_hash=fictional&type=email'),
    );
    expect(response.headers.get('location')).toBe('https://carecircle.example/dashboard');
  });
  it('clears the invitation navigation hint only after the authorized response succeeds', async () => {
    mocks.rpc.mockResolvedValue({ data: 'circle-id', error: null });
    mocks.updateUser.mockResolvedValue({ error: null });
    expect(await service('POST', ['invitations', 'a'.repeat(64)], { accept: true })).toMatchObject({
      accepted: true,
      circle_id: 'circle-id',
    });
    expect(mocks.rpc).toHaveBeenCalledWith('respond_invitation', {
      p_token: 'a'.repeat(64),
      p_accept: true,
    });
    expect(mocks.updateUser).toHaveBeenCalledWith({ data: { pending_invitation: null } });
  });
  it('does not clear or accept an invitation when its authorized database response fails', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'Unavailable' } });
    await expect(
      service('POST', ['invitations', 'a'.repeat(64)], { accept: true }),
    ).rejects.toThrow();
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });
});

it('preserves private calendar dates while rejecting extra external navigation parameters', () => {
  const calendar = '/circles/20000000-0000-4000-8000-000000000001/calendar?date=2026-10-20';
  expect(authDestination(calendar)).toBe(calendar);
  expect(authDestination(calendar + '&next=https://evil.example')).toBe('/dashboard');
});

it('resends confirmation through the fixed app callback and rejects unexpected fields', async () => {
  mocks.resend.mockResolvedValue({ error: null });
  await authService('resend', { email: 'fictional@example.com' }, 'https://carecircle.example');
  expect(mocks.resend).toHaveBeenCalledWith({
    type: 'signup',
    email: 'fictional@example.com',
    options: { emailRedirectTo: 'https://carecircle.example/auth/callback' },
  });
  await expect(
    authService(
      'resend',
      { email: 'fictional@example.com', redirect: 'https://evil.example' },
      'https://carecircle.example',
    ),
  ).rejects.toThrow();
});

describe('registration session handling', () => {
  const input = {
    email: 'fiction@example.invalid',
    password: 'fictional-password',
    display_name: 'Fictional Member',
  };
  it('opens the dashboard for an immediate session without exposing tokens', async () => {
    mocks.signUp.mockResolvedValue({
      data: { session: { access_token: 'private-test-token' } },
      error: null,
    });
    expect(await authService('register', input, 'https://carecircle.example')).toEqual({
      signed_in: true,
      next: '/dashboard',
    });
  });
  it('preserves the invitation destination without automatically accepting it', async () => {
    mocks.signUp.mockResolvedValue({
      data: { session: { access_token: 'private-test-token' } },
      error: null,
    });
    expect(
      await authService('register', { ...input, next: invitation }, 'https://carecircle.example'),
    ).toEqual({ signed_in: true, next: invitation });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it('retains confirmation guidance when email verification is restored', async () => {
    mocks.signUp.mockResolvedValue({ data: { session: null }, error: null });
    expect(await authService('register', input, 'https://carecircle.example')).toEqual({
      signed_in: false,
      message: 'Check your email to verify your account before signing in.',
    });
  });
  it('does not report a signed-in account on provider failure', async () => {
    mocks.signUp.mockResolvedValue({
      data: { session: null },
      error: { message: 'Duplicate account' },
    });
    await expect(authService('register', input, 'https://carecircle.example')).rejects.toThrow(
      'Registration could not be completed',
    );
  });
});
