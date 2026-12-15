import { requireAdminPage } from '@/server/page-auth';
import { CountriesSettings } from '@/components/settings/CountriesSettings';

export default async function CountriesSettingsPage() {
  await requireAdminPage();
  return <CountriesSettings />;
}
