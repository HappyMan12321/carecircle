export const dynamic = 'force-dynamic';
import { ProtectedWorkspace } from '@/components/protected-workspace';
export default function Page() {
  return <ProtectedWorkspace view="settings" />;
}
