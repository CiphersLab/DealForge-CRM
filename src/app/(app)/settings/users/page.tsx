import { requirePagePermission } from '@/server/page-auth';
import { UsersSettings } from '@/components/settings/UsersSettings';

export default async function UsersSettingsPage() {
  await requirePagePermission('users:manage');
  return <UsersSettings />;
}
