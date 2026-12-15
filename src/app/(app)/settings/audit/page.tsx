import { requirePagePermission } from '@/server/page-auth';
import { AuditLogsPage } from '@/components/settings/AuditLogsPage';

export default async function AuditLogsRoutePage() {
  await requirePagePermission('audit:view');
  return <AuditLogsPage />;
}
