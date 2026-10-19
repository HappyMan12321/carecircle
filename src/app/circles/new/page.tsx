export const dynamic = 'force-dynamic';
import { NewCircleForm } from '@/components/circles/new-circle';
import { requireUser } from '@/lib/database/server';
import { redirect } from 'next/navigation';
export default async function Page() {
  try {
    await requireUser();
  } catch {
    redirect('/login');
  }
  return <NewCircleForm />;
}
