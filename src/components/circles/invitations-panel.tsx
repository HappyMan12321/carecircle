'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useDraft } from '@/components/draft-protection';
import { autoRefresh } from '@/lib/auto-refresh';
import { api } from '@/lib/api';
import { formatDate } from '@/components/ui/primitives';
type Invitation = { id: string; email: string; status: string; expires_at: string };
export function InvitationsPanel({ circleId, demo }: { circleId: string; demo: boolean }) {
  const draft = useDraft();
  const inFlight = useRef(false),
    version = useRef(0);
  const [items, setItems] = useState<Invitation[] | null>(null);
  const [email, setEmail] = useState(''),
    [error, setError] = useState(''),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false);
  const [link, setLink] = useState<{ email: string; url: string } | null>(null);
  const base = `circles/${circleId}/invitations`;
  const load = useCallback(async () => {
    const attempt = ++version.current;
    try {
      const result = demo
        ? JSON.parse(sessionStorage.getItem('carecircle-demo-invitations') || '[]')
        : await api<Invitation[]>(base);
      if (attempt === version.current) setItems(result);
    } catch {
      if (attempt !== version.current) return;
      setError('Invitations could not be loaded. Try refreshing the list.');
    }
  }, [base, demo]);
  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    const stop = autoRefresh(() => {
      if (!inFlight.current) void load();
    });
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [load]);
  async function create(address: string) {
    if (demo) {
      const invitation = {
        id: crypto.randomUUID(),
        email: address,
        status: 'pending',
        expires_at: new Date(Date.now() + 7 * 86400000).toISOString(),
      };
      const saved: Invitation[] = JSON.parse(
        sessionStorage.getItem('carecircle-demo-invitations') || '[]',
      );
      sessionStorage.setItem('carecircle-demo-invitations', JSON.stringify([invitation, ...saved]));
      return `${location.origin}/demo?view=members`;
    }
    return (await api<{ url: string }>(base, 'POST', { email: address })).url;
  }
  async function revoke(id: string) {
    if (demo) {
      const saved: Invitation[] = JSON.parse(
        sessionStorage.getItem('carecircle-demo-invitations') || '[]',
      );
      sessionStorage.setItem(
        'carecircle-demo-invitations',
        JSON.stringify(saved.filter((i) => i.id !== id)),
      );
    } else await api(`${base}/${id}`, 'DELETE');
  }
  async function run(action: () => Promise<void>) {
    inFlight.current = true;
    version.current++;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to update invitations.');
    } finally {
      await load();
      setBusy(false);
      inFlight.current = false;
    }
  }
  return (
    <section className="panel invite-panel">
      <h2>Invite your family</h2>
      <p>
        Create a private link, then share it yourself. CareCircle does not send an invitation email.
      </p>
      {demo && (
        <p className="muted">
          Demo invitations are fictional and stay in this tab. They do not grant access.
        </p>
      )}
      <form
        onChange={draft.changed}
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            const address = email.trim().toLowerCase();
            const url = await create(address);
            setLink({ email: address, url });
            setEmail('');
            draft.saved();
            setMessage('Invitation created. Copy the link and share it with your family member.');
          });
        }}
      >
        <label>
          Email address
          <input
            type="email"
            required
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="family@example.com"
          />
        </label>
        <button className="btn primary" disabled={busy}>
          {busy ? 'Please wait…' : 'Create invitation'}
        </button>
      </form>
      {link && (
        <div className="invitation-result">
          <strong>Share with {link.email}</strong>
          <p>Expires in 7 days. They must verify this email address to join.</p>
          <input
            aria-label="Secure invitation link"
            readOnly
            value={link.url}
            onFocus={(e) => e.target.select()}
          />
          <button
            className="btn secondary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link.url);
                setMessage('Link copied.');
              } catch {
                setError('Select and copy the link above.');
              }
            }}
          >
            Copy link
          </button>
        </div>
      )}
      <h3>Invitations</h3>
      <button
        className="text-btn"
        disabled={busy}
        onClick={() => {
          setError('');
          void load();
        }}
      >
        Refresh invitations
      </button>
      {items === null ? (
        error ? (
          <p>Invitation list unavailable.</p>
        ) : (
          <p role="status">Loading invitations…</p>
        )
      ) : !items.length ? (
        <p>No invitations yet.</p>
      ) : (
        <ul className="invitation-list">
          {items.map((item) => {
            const expired = new Date(item.expires_at) < new Date();
            const active = item.status === 'pending' && !expired;
            return (
              <li key={item.id}>
                <strong>{item.email}</strong>
                <p>
                  {expired && item.status === 'pending' ? 'Expired' : item.status} ·{' '}
                  {active ? 'Expires' : 'Expiry'}{' '}
                  {formatDate(item.expires_at, { dateStyle: 'medium' })}
                </p>
                {active && (
                  <div className="resource-actions">
                    <button
                      className="btn secondary"
                      disabled={busy}
                      onClick={() => {
                        if (
                          !confirm(
                            'Replace this invitation? The old link will stop working. Share the new link afterwards.',
                          )
                        )
                          return;
                        void run(async () => {
                          const url = await create(item.email);
                          setLink({ email: item.email, url });
                          try {
                            await revoke(item.id);
                            setMessage('Replacement created. The old link no longer works.');
                          } catch {
                            throw new Error(
                              'New link created, but the old invitation could not be revoked. Revoke the older entry below.',
                            );
                          }
                        });
                      }}
                    >
                      Replace link
                    </button>
                    <button
                      className="text-btn danger"
                      disabled={busy}
                      onClick={() => {
                        if (
                          confirm(
                            `Revoke the invitation for ${item.email}? This link will stop working.`,
                          )
                        )
                          void run(async () => {
                            await revoke(item.id);
                            if (link?.email === item.email) setLink(null);
                            setMessage('Invitation revoked.');
                          });
                      }}
                    >
                      Revoke invitation
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p className="muted">
        For privacy, existing invitation links cannot be recovered. Replace a pending link if you
        need a fresh copy.
      </p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
