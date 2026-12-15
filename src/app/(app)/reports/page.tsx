import { requirePagePermission } from '@/server/page-auth';
import { ReportsPage } from '@/components/reports/ReportsPage';

export default async function ReportsRoutePage() {
  await requirePagePermission('reports:view');
  return <ReportsPage />;
}
