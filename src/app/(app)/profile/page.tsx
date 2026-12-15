import { requirePageUser } from '@/server/page-auth';
import { ProfilePage } from '@/components/settings/ProfilePage';

export default async function ProfileRoutePage() {
  await requirePageUser();
  return <ProfilePage />;
}
