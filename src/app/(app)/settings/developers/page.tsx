import { requireAdminPage } from '@/server/page-auth';
import { DevelopersSettings } from '@/components/settings/DevelopersSettings';

export default async function DevelopersSettingsPage() {
  await requireAdminPage();
  return <DevelopersSettings />;
}
