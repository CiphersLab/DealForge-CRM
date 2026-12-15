'use client';

import { useRouter } from 'next/navigation';
import { ConversationsPage } from '@/components/conversations/ConversationsPage';

export function ConversationsClient() {
  const router = useRouter();
  return <ConversationsPage onSelectLead={(leadId) => router.push(`/leads/${leadId}`)} />;
}
