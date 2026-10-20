export const dynamic = 'force-dynamic';
import { ProtectedWorkspace } from '@/components/protected-workspace';
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ circleId: string }>;
  searchParams: Promise<{ filter?: string | string[] }>;
}) {
  const [{ circleId }, query] = await Promise.all([params, searchParams]);
  return (
    <ProtectedWorkspace
      circleId={circleId}
      view="appointments"
      filter={typeof query.filter === 'string' ? query.filter : undefined}
    />
  );
}
