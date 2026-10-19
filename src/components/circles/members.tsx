'use client';
import { useState } from 'react';
import { Mail, Plus, Shield, LogOut } from 'lucide-react';
import { api } from '@/lib/api';
import type { CircleData } from '@/types/domain';
import { Avatar, type Mutation } from '@/components/ui/primitives';
export function Members({
  data,
  userId,
  demo,
  mutate,
}: {
  data: CircleData;
  userId: string;
  demo: boolean;
  mutate: Mutation;
}) {
  const [email, setEmail] = useState(''),
    [link, setLink] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  return (
    <div className="members-layout">
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Your people</h2>
            <p>Care is better when it’s shared.</p>
          </div>
          <span className="count">{data.members.length}</span>
        </div>
        {data.members.map((m) => (
          <div className="member-row" key={m.user_id}>
            <Avatar name={m.profiles.display_name} size="large" />
            <div>
              <h3>
                {m.profiles.display_name}
                {m.user_id === userId && <small> (you)</small>}
              </h3>
              <p>
                {m.role === 'owner' ? (
                  <>
                    <Shield size={12} /> Circle owner
                  </>
                ) : (
                  'Circle member'
                )}
              </p>
            </div>
            {(m.user_id === userId || data.role === 'owner') && (
              <button
                className="text-btn danger"
                onClick={() => {
                  if (
                    confirm(
                      m.user_id === userId
                        ? 'Leave this circle? The only owner cannot leave.'
                        : 'Remove this member? Their open responsibilities will become unassigned.',
                    )
                  )
                    void mutate(`members/${m.user_id}`, 'DELETE')
                      .then(() => {
                        if (!demo) window.location.assign('/dashboard');
                      })
                      .catch(() => {});
                }}
              >
                <LogOut size={14} />
                {m.user_id === userId ? 'Leave' : 'Remove'}
              </button>
            )}
          </div>
        ))}
      </section>
      {data.role === 'owner' && (
        <section className="panel invite-panel">
          <span className="stat-icon lavender">
            <Mail size={23} />
          </span>
          <h2>Make your circle a little bigger.</h2>
          <p>Invite someone you trust to share everyday responsibilities.</p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError('');
              setLink('');
              try {
                if (demo) {
                  setError(
                    'This is a fictional demo. Connect Supabase to create secure invitations.',
                  );
                  return;
                }
                const r = await api<{ url: string }>(
                  `circles/${data.circle.id}/invitations`,
                  'POST',
                  { email },
                );
                setLink(r.url);
              } catch (e) {
                setError(e instanceof Error ? e.message : 'Unable to invite.');
              } finally {
                setBusy(false);
              }
            }}
          >
            <label>
              Email address
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="family@example.com"
              />
            </label>
            <button className="btn primary" disabled={busy}>
              <Plus size={16} />
              {busy ? 'Creating…' : 'Create invitation'}
            </button>
          </form>
          {link && (
            <div className="invitation-result">
              <strong>Share this private link with {email}</strong>
              <p>Expires in 7 days. They must verify this email address to join.</p>
              <input
                aria-label="Secure invitation link"
                readOnly
                value={link}
                onFocus={(e) => e.target.select()}
              />
              <button
                className="text-btn"
                onClick={() =>
                  void navigator.clipboard
                    .writeText(link)
                    .catch(() => setError('Select and copy the link above.'))
                }
              >
                Copy link
              </button>
              <button
                className="text-btn danger"
                onClick={async () => {
                  try {
                    const items = await api<{ id: string; email: string; status: string }[]>(
                      `circles/${data.circle.id}/invitations`,
                    );
                    const pending = items.find(
                      (i) => i.email === email.toLowerCase() && i.status === 'pending',
                    );
                    if (pending) {
                      await api(`circles/${data.circle.id}/invitations/${pending.id}`, 'DELETE');
                      setLink('');
                    }
                  } catch (e) {
                    setError(e instanceof Error ? e.message : 'Unable to revoke.');
                  }
                }}
              >
                Revoke latest invitation
              </button>
            </div>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <small>Only invited people can join. Your circle stays private.</small>
        </section>
      )}
    </div>
  );
}
