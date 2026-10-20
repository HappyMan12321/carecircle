import { CareWorkspace } from '@/components/care-workspace';
import { workspaceView } from '@/features/circles/filters';
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  return (
    <CareWorkspace
      demo
      initialView={workspaceView(query.view)}
      initialFilter={typeof query.filter === 'string' ? query.filter : undefined}
    />
  );
}
