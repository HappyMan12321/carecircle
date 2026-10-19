export const dynamic = 'force-dynamic';
import { Suspense } from 'react';
import { AuthForm } from '@/components/auth-form';
import { configured } from '@/lib/database/server';
export default function Page() {
  return (
    <Suspense fallback={<p>Loading…</p>}>
      <AuthForm mode="password" configured={configured()} />
    </Suspense>
  );
}
