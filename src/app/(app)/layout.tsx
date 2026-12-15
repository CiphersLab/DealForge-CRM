import { requirePageUser } from '@/server/page-auth';
import { AppShell } from '@/components/layout/AppShell';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser();
  return <AppShell initialUser={user}>{children}</AppShell>;
}
