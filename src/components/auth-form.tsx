'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowRight, Shield } from 'lucide-react';
import { api } from '@/lib/api';
import { Logo, Safety } from '@/components/ui/primitives';
import { PasswordInput } from './password-input';
import { authDestination, authLink, invitationDestination } from '@/lib/auth-destination';
export function AuthForm({
  mode,
  configured,
}: {
  mode: 'login' | 'register' | 'reset' | 'password';
  configured: boolean;
}) {
  const params = useSearchParams();
  const destination = authDestination(params.get('next'));
  const [error, setError] = useState(''),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false),
    [confirmationEmail, setConfirmationEmail] = useState(''),
    [resendAfter, setResendAfter] = useState(0);
  const title =
    mode === 'login'
      ? 'Welcome back to your circle.'
      : mode === 'register'
        ? 'A little help starts here.'
        : mode === 'password'
          ? 'A fresh start.'
          : 'Let’s get you back in.';
  return (
    <div className="auth-page">
      <aside className="auth-story">
        <Link href="/">
          <Logo />
        </Link>
        <div>
          <span className="eyebrow">THE EVERYDAY, SHARED.</span>
          <h2>
            A little less
            <br />
            to carry.
          </h2>
          <p>Keep the people you love and the practical details in one place.</p>
          <ul className="auth-promises">
            <li>Clear responsibilities</li>
            <li>Visits and rides, planned</li>
            <li>Updates everyone can find</li>
          </ul>
          <span className="auth-private">
            <Shield size={16} /> Your family’s space stays private.
          </span>
        </div>
        <small>A little coordination. A lot of care.</small>
      </aside>
      <main className="auth-main">
        <div className="auth-box">
          <Link className="auth-mobile-logo" href="/">
            <Logo />
          </Link>
          <div className="eyebrow">
            {mode === 'register' ? 'MAKE ROOM FOR A LITTLE HELP' : 'YOUR SHARED SPACE'}
          </div>
          <h1>{title}</h1>
          <p>
            {mode === 'login'
              ? 'Sign in to see how your people are doing.'
              : mode === 'register'
                ? 'Create your account. Bring your people together.'
                : mode === 'password'
                  ? 'Choose a password with at least 10 characters.'
                  : 'Enter your email and we’ll send you a reset link.'}
          </p>
          {!configured && (
            <div className="setup-note">
              <strong>Account sign-in is temporarily unavailable.</strong>
              <p>You can still explore the fictional demo while account access is unavailable.</p>
              <Link href="/demo">
                Explore the fictional demo <ArrowRight size={14} />
              </Link>
            </div>
          )}
          {params.get('error') && (
            <p role="alert" className="form-error">
              That verification link is invalid or expired. Please request a new one.
            </p>
          )}
          {confirmationEmail && (
            <section className="confirmation-state">
              <h2>Check your email</h2>
              {message && <p role="status">{message}</p>}
              {error && (
                <p role="alert" className="form-error">
                  {error}
                </p>
              )}
              <p>
                Open the confirmation email sent to {confirmationEmail}. Check Junk if it is
                missing.
              </p>
              <p>You need to verify your email before signing in.</p>
              <button
                type="button"
                className="btn secondary"
                disabled={busy}
                onClick={async () => {
                  if (Date.now() < resendAfter) {
                    setMessage(
                      'Please wait one minute after the last email before requesting another.',
                    );
                    return;
                  }
                  setBusy(true);
                  setError('');
                  try {
                    const result = await api<{ message: string }>('auth/resend', 'POST', {
                      email: confirmationEmail,
                    });
                    setMessage(result.message);
                    setResendAfter(Date.now() + 60000);
                  } catch (e) {
                    setError(e instanceof Error ? e.message : 'Unable to resend.');
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Resend confirmation email
              </button>
              <button
                type="button"
                className="text-btn"
                onClick={() => {
                  setConfirmationEmail('');
                  setMessage('');
                }}
              >
                Use a different email
              </button>
              <Link className="text-btn" href={authLink('login', destination)}>
                Continue to sign in
              </Link>
            </section>
          )}
          <form
            hidden={!!confirmationEmail}
            className="form-grid single"
            onSubmit={async (e) => {
              e.preventDefault();
              setError('');
              setMessage('');
              setBusy(true);
              const form = e.currentTarget;
              const f = new FormData(form);
              const action =
                mode === 'register'
                  ? 'register'
                  : mode === 'reset'
                    ? 'reset'
                    : mode === 'password'
                      ? 'password'
                      : 'login';
              try {
                const body =
                  mode === 'password'
                    ? { password: f.get('password') }
                    : mode === 'reset'
                      ? { email: f.get('email') }
                      : {
                          email: f.get('email'),
                          password: f.get('password'),
                          ...(mode === 'register'
                            ? {
                                display_name: f.get('display_name'),
                                next: invitationDestination(destination) || undefined,
                              }
                            : {}),
                        };
                const result = await api<{
                  message?: string;
                  next?: string | null;
                  signed_in?: boolean;
                }>(`auth/${action}`, 'POST', body);
                if (mode === 'login' || (mode === 'register' && result.signed_in)) {
                  window.location.assign(
                    params.get('next') ? destination : authDestination(result.next),
                  );
                } else {
                  setMessage(result.message || 'Saved.');
                  if (mode === 'register') {
                    setConfirmationEmail(String(f.get('email')));
                    form.reset();
                    setResendAfter(Date.now() + 60000);
                  }
                }
              } catch (e) {
                setError(e instanceof Error ? e.message : 'Please try again.');
              } finally {
                setBusy(false);
              }
            }}
          >
            {mode === 'register' && (
              <label>
                Your name
                <input
                  autoComplete="name"
                  name="display_name"
                  placeholder="What should we call you?"
                  required
                  maxLength={80}
                />
              </label>
            )}
            {mode !== 'password' && (
              <label>
                Email address
                <input
                  autoComplete="email"
                  type="email"
                  name="email"
                  placeholder="you@example.com"
                  required
                  maxLength={254}
                />
              </label>
            )}
            {mode !== 'reset' && (
              <label>
                {mode === 'password' ? 'New password' : 'Password'}
                <PasswordInput
                  aria-label={mode === 'password' ? 'New password' : 'Password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  name="password"
                  required
                  minLength={mode === 'login' ? 1 : 10}
                  maxLength={128}
                  placeholder={mode === 'login' ? 'Your password' : 'At least 10 characters'}
                />
                {mode !== 'login' && (
                  <span className="password-hint">Use at least 10 characters.</span>
                )}
              </label>
            )}
            {mode === 'login' && (
              <Link className="forgot-link" href="/forgot-password">
                Forgot your password?
              </Link>
            )}
            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}
            {message && (
              <p role="status" className="form-success">
                {message}
              </p>
            )}
            <button className="btn primary" disabled={busy || !configured}>
              {busy
                ? 'One moment…'
                : mode === 'login'
                  ? 'Sign in'
                  : mode === 'register'
                    ? 'Create my account'
                    : mode === 'password'
                      ? 'Save new password'
                      : 'Send reset link'}
              <ArrowRight size={16} />
            </button>
          </form>
          <p className="auth-other">
            {mode === 'login' ? (
              <>
                New to CareCircle?{' '}
                <Link href={authLink('register', destination)}>Create an account</Link>
              </>
            ) : (
              <>
                Already have an account? <Link href={authLink('login', destination)}>Sign in</Link>
              </>
            )}
          </p>
          {mode === 'password' && message && (
            <Link href="/dashboard" className="btn secondary">
              Continue to dashboard
            </Link>
          )}
          <Safety />
        </div>
      </main>
    </div>
  );
}
