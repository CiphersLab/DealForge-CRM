import { redirect } from 'next/navigation';
import { requireAdminPage } from '@/server/page-auth';

export default async function SettingsIndexPage() {
  await requireAdminPage();
  redirect('/settings/general');
}
