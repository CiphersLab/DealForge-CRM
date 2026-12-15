import { redirect } from 'next/navigation';
import { requirePageUser } from '@/server/page-auth';

export default async function NotificationsSettingsPage() {
  await requirePageUser();
  redirect('/follow-ups');
}
