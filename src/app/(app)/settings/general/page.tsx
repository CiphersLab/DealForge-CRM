import { requireAdminPage } from '@/server/page-auth';
import { GeneralSettings } from '@/components/settings/GeneralSettings';

export default async function GeneralSettingsPage() {
  await requireAdminPage();
  return <GeneralSettings />;
}
