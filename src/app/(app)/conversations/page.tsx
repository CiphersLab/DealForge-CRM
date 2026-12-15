import { requirePagePermission } from '@/server/page-auth';
import { ConversationsClient } from './ConversationsClient';

export default async function ConversationsRoutePage() {
  await requirePagePermission('messages:view');
  return <ConversationsClient />;
}
