'use client';
import { useDraft } from '@/components/draft-protection';
import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Heart } from 'lucide-react';
import { api } from '@/lib/api';
import { Logo, Safety } from '@/components/ui/primitives';
export function NewCircleForm() {
  const draft = useDraft();
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  return (
    <main className="standalone-page">
      <Link href="/dashboard">
        <Logo />
      </Link>
      <section className="panel new-circle-panel">
        <span className="stat-icon peach">
          <Heart size={24} />
        </span>
        <div className="eyebrow">BRING YOUR PEOPLE TOGETHER</div>
        <h1>Create your care circle</h1>
        <p>
          Create a private place to coordinate everyday responsibilities. Circle members can view
          shared tasks, notes and attached files.
        </p>
        <form
          className="form-grid single"
          onChange={draft.changed}
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            const f = new FormData(e.currentTarget);
            try {
              const data = await api<{ id: string }>('circles', 'POST', {
                name: f.get('name'),
                description: f.get('description'),
                preferred_name: f.get('preferred_name'),
              });
              draft.saved();
              window.location.assign(`/circles/${data.id}`);
            } catch (e) {
              setError(e instanceof Error ? e.message : 'Unable to create circle.');
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>
            Circle name
            <input name="name" required maxLength={160} placeholder="e.g. Mom’s care circle" />
          </label>
          <label>
            Care recipient’s preferred name
            <input
              name="preferred_name"
              required
              maxLength={80}
              placeholder="What do you call your loved one?"
            />
          </label>
          <label>
            A little about your circle <span className="optional">optional</span>
            <textarea
              name="description"
              maxLength={2000}
              rows={3}
              placeholder="What would you like to coordinate together?"
            />
          </label>
          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}
          <button className="btn primary" disabled={busy}>
            {busy ? 'Creating…' : 'Create our circle'}
            <ArrowRight size={16} />
          </button>
        </form>
        <Link className="text-btn" href="/dashboard">
          Back to dashboard
        </Link>
        <Safety />
      </section>
    </main>
  );
}
