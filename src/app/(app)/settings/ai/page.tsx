import { requireAdminPage } from '@/server/page-auth';
import { AiSettingsPage } from '@/components/settings/AiSettingsPage';

export default async function AiSettingsRoutePage() {
  await requireAdminPage();
  return <AiSettingsPage />;
}
