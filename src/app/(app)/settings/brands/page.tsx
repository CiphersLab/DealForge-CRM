import { requireAdminPage } from '@/server/page-auth';
import { BrandsSettings } from '@/components/settings/BrandsSettings';

export default async function BrandsSettingsPage() {
  await requireAdminPage();
  return <BrandsSettings />;
}
