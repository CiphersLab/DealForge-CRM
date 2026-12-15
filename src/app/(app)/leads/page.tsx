import { requirePagePermission } from '@/server/page-auth';
import { LeadsClient } from './LeadsClient';

export default async function LeadsPage() {
  await requirePagePermission('leads:view');
  return <LeadsClient />;
}
