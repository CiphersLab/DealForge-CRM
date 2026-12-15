import { requirePageUser } from '@/server/page-auth';
import { DashboardClient } from './DashboardClient';

export default async function DashboardPage() {
  await requirePageUser();
  return <DashboardClient />;
}
