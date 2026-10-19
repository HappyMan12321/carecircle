'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowRight, Shield } from 'lucide-react';
import { api } from '@/lib/api';
import { Logo, Safety } from '@/components/ui/primitives';
export function AuthForm({
  mode,
  configured,
}: {
  mode: 'login' | 'register' | 'reset' | 'password';
  configured: boolean;
}) {
  const params = useSearchParams();
  const [error, setError] = useState(''),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false);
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
          <span className="auth-flower" aria-hidden="true">
            ✳
          </span>
          <h2>
            No one should
            <br />
            have to care
            <br />
            <em>alone.</em>
          </h2>
          <p>Share the everyday. Make room for each other.</p>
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
              <strong>Your private workspace is almost ready.</strong>
              <p>Connect Supabase using the project’s setup guide to enable accounts.</p>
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
          <form
            className="form-grid single"
            onSubmit={async (e) => {
              e.preventDefault();
              setError('');
              setMessage('');
              setBusy(true);
              const f = new FormData(e.currentTarget);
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
                          ...(mode === 'register' ? { display_name: f.get('display_name') } : {}),
                        };
                const result = await api<{ message?: string }>(`auth/${action}`, 'POST', body);
                if (mode === 'login') {
                  const next = params.get('next');
                  window.location.assign(
                    next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard',
                  );
                } else setMessage(result.message || 'Saved.');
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
                  placeholder="How should we call you?"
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
                <input
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  type="password"
                  name="password"
                  required
                  minLength={mode === 'login' ? 1 : 10}
                  maxLength={128}
                  placeholder={mode === 'login' ? 'Your password' : 'At least 10 characters'}
                />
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
                New to CareCircle? <Link href="/register">Start your circle</Link>
              </>
            ) : (
              <>
                Already have an account? <Link href="/login">Sign in</Link>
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
