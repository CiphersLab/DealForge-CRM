import { requireAdminPage } from '@/server/page-auth';
import { LeadStatusesSettings } from '@/components/settings/LeadStatusesSettings';

export default async function LeadStatusesSettingsPage() {
  await requireAdminPage();
  return <LeadStatusesSettings />;
}
