import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/database/server';
import { CareWorkspace } from './care-workspace';
export async function ProtectedWorkspace({
  view = 'overview',
  circleId,
  filter,
}: {
  view?: string;
  circleId?: string;
  filter?: string;
}) {
  let session;
  try {
    session = await requireUser();
  } catch {
    redirect('/login');
  }
  const { data: profile } = await session.db
    .from('profiles')
    .select('display_name')
    .eq('id', session.user.id)
    .single();
  return (
    <CareWorkspace
      initialView={view}
      initialFilter={filter}
      circleId={circleId}
      userId={session.user.id}
      displayName={profile?.display_name || 'Circle member'}
    />
  );
}
