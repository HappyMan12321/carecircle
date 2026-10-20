export const dynamic = 'force-dynamic';
import { Suspense } from 'react';
import Link from 'next/link';
import { AuthForm } from '@/components/auth-form';
import { configured, database } from '@/lib/database/server';
import { Logo } from '@/components/ui/primitives';
export default async function Page() {
  let valid = false;
  if (configured()) {
    try {
      const db = await database();
      const {
        data: { user },
        error,
      } = await db.auth.getUser();
      valid = !!user && !error;
    } catch {}
  }
  if (!valid)
    return (
      <main className="standalone-page">
        <Link href="/">
          <Logo />
        </Link>
        <section className="panel new-circle-panel">
          <h1>Open your reset link</h1>
          <p>
            To choose a new password, open the latest reset email. If the link has expired, request
            another one.
          </p>
          <Link className="btn primary" href="/forgot-password">
            Request a new reset link
          </Link>
          <Link className="text-btn" href="/login">
            Back to sign in
          </Link>
        </section>
      </main>
    );
  return (
    <Suspense fallback={<p>Loading…</p>}>
      <AuthForm mode="password" configured={configured()} />
    </Suspense>
  );
}
