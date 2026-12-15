import { requirePagePermission } from '@/server/page-auth';
import { FollowUpsClient } from './FollowUpsClient';

export default async function FollowUpsRoutePage() {
  await requirePagePermission('followups:view');
  return <FollowUpsClient />;
}
