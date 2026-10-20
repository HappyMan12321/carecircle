'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Users } from 'lucide-react';
import { api } from '@/lib/api';
import { Logo, Safety } from '@/components/ui/primitives';
import { authLink } from '@/lib/auth-destination';
export function Invitation({ token }: { token: string }) {
  const [valid, setValid] = useState<boolean | null>(null),
    [error, setError] = useState(''),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    let cancelled = false;
    api<{ valid: boolean }>(`invitations/${token}`)
      .then((r) => {
        if (!cancelled) setValid(r.valid);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Invitation unavailable.');
      });
    return () => {
      cancelled = true;
    };
  }, [token]);
  async function respond(accept: boolean) {
    setBusy(true);
    setError('');
    try {
      const r = await api<{ circle_id: string | null }>(`invitations/${token}`, 'POST', { accept });
      if (r.circle_id) window.location.assign(`/circles/${r.circle_id}`);
      else {
        setMessage('Invitation declined.');
        setValid(false);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to respond.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="standalone-page">
      <Link href="/">
        <Logo />
      </Link>
      <section className="panel new-circle-panel">
        <span className="stat-icon lavender">
          <Users size={24} />
        </span>
        <h1>
          There’s a place
          <br />
          for you in the circle.
        </h1>
        <p>
          Sign in with the verified email address chosen by the sender. Circle details stay private
          until you join.
        </p>
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        {message && <p role="status">{message}</p>}
        {valid === null && !error && <p role="status">Checking your invitation…</p>}
        {valid === true ? (
          <div className="hero-actions">
            <button className="btn primary" disabled={busy} onClick={() => void respond(true)}>
              Join the care circle
            </button>
            <button className="btn secondary" disabled={busy} onClick={() => void respond(false)}>
              Decline
            </button>
          </div>
        ) : (
          <>
            <p>
              {valid === false && !message
                ? 'This invitation has expired, was already used, or belongs to a different verified email. Ask the sender for a new link.'
                : ''}
            </p>
            <div className="hero-actions">
              <Link className="btn primary" href={authLink('login', `/invitations/${token}`)}>
                Sign in
              </Link>
              <Link className="btn secondary" href={authLink('register', `/invitations/${token}`)}>
                Create an account
              </Link>
            </div>
          </>
        )}
        <Safety />
      </section>
    </main>
  );
}
