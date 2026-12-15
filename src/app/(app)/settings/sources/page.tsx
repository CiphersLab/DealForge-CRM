import { requireAdminPage } from '@/server/page-auth';
import { LeadSourcesSettings } from '@/components/settings/LeadSourcesSettings';

export default async function LeadSourcesSettingsPage() {
  await requireAdminPage();
  return <LeadSourcesSettings />;
}
