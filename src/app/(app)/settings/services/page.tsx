import { requireAdminPage } from '@/server/page-auth';
import { ServicesSettings } from '@/components/settings/ServicesSettings';

export default async function ServicesSettingsPage() {
  await requireAdminPage();
  return <ServicesSettings />;
}
