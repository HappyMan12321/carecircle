export const dynamic = 'force-dynamic';
import { ProtectedWorkspace } from '@/components/protected-workspace';
export default async function Page({ params }: { params: Promise<{ circleId: string }> }) {
  const { circleId } = await params;
  return <ProtectedWorkspace circleId={circleId} view="appointments" />;
}
