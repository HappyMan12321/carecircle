'use client';
import { useDraft } from '@/components/draft-protection';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { api } from '@/lib/api';
import type { CircleData } from '@/types/domain';
export function SettingsPanel({
  data,
  displayName,
  demo,
  onSaved,
}: {
  data: CircleData;
  displayName: string;
  demo: boolean;
  onSaved: () => void;
}) {
  const accountDraft = useDraft(),
    circleDraft = useDraft();
  const [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false),
    [preference, setPreference] = useState<boolean | null>(demo ? true : null);
  useEffect(() => {
    if (demo) return;
    let active = true;
    api<{ in_app_reminders: boolean }>('preferences')
      .then((p) => {
        if (active) setPreference(p.in_app_reminders);
      })
      .catch((e) => {
        if (active) setMessage(e instanceof Error ? e.message : 'Unable to load preferences.');
      });
    return () => {
      active = false;
    };
  }, [demo]);
  async function save(e: React.FormEvent<HTMLFormElement>, circle = false) {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    const f = new FormData(e.currentTarget);
    try {
      if (demo) {
        setMessage('Settings are available after connecting your private Supabase project.');
        return;
      }
      if (circle)
        await api(`circles/${data.circle.id}`, 'PATCH', {
          name: f.get('name'),
          description: f.get('description'),
          preferred_name: f.get('preferred_name'),
        });
      else {
        await api('profile', 'PATCH', { display_name: f.get('display_name') });
        await api('preferences', 'PATCH', { in_app_reminders: f.get('in_app_reminders') === 'on' });
      }
      (circle ? circleDraft : accountDraft).saved();
      setMessage('Your changes are saved.');
      onSaved();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Unable to save.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="settings-grid">
      <section className="panel padded">
        <h2>Your account</h2>
        <form
          className="form-grid single"
          onChange={accountDraft.changed}
          onSubmit={(e) => void save(e)}
        >
          <label>
            Your preferred name
            <input name="display_name" required maxLength={80} defaultValue={displayName} />
          </label>
          {preference === null ? (
            <p role="status">Loading your preferences…</p>
          ) : (
            <label className="checkbox-label">
              <input
                type="checkbox"
                name="in_app_reminders"
                checked={preference}
                onChange={(e) => setPreference(e.target.checked)}
              />{' '}
              In-app deadline and appointment reminders
            </label>
          )}
          <p className="muted">
            Reminders appear in the notification bell while you use CareCircle. Email, SMS and push
            reminders are not enabled.
          </p>
          <button className="btn primary" disabled={busy || preference === null}>
            Save preferences
          </button>
        </form>
        <Link className="text-btn" href="/forgot-password">
          Reset your password <ArrowUpRight size={14} />
        </Link>
      </section>
      {data.role === 'owner' && (
        <section className="panel padded">
          <h2>Circle details</h2>
          <form
            className="form-grid single"
            onChange={circleDraft.changed}
            onSubmit={(e) => void save(e, true)}
          >
            <label>
              Circle name
              <input name="name" required maxLength={160} defaultValue={data.circle.name} />
            </label>
            <label>
              Recipient’s preferred name
              <input
                name="preferred_name"
                required
                maxLength={80}
                defaultValue={data.circle.care_recipients?.[0]?.preferred_name}
              />
            </label>
            <label>
              Description
              <textarea
                name="description"
                maxLength={2000}
                defaultValue={data.circle.description}
              />
            </label>
            <button className="btn primary" disabled={busy}>
              Save circle details
            </button>
          </form>
        </section>
      )}
      <section className="panel padded">
        <h2>Your information</h2>
        <p>
          Current circle members can view shared tasks, notes and files. Only circle owners manage
          membership. File downloads require sign-in.
        </p>
        <button
          type="button"
          className="btn secondary"
          onClick={() => {
            const blob = new Blob(
              [JSON.stringify({ exported_at: new Date().toISOString(), circle: data }, null, 2)],
              { type: 'application/json' },
            );
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'carecircle-data.json';
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          }}
        >
          Download current circle data
        </button>
        <p className="muted">
          Includes the currently loaded tasks, appointments, members, completions and latest 100
          activity updates. Attached files are downloaded separately from task details. Store this
          download privately.
        </p>
        <Link className="text-btn" href="/help">
          Privacy and help
        </Link>
      </section>
      {message && (
        <p role="status" className="alert">
          {message}
        </p>
      )}
    </div>
  );
}
