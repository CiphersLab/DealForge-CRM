'use client';

import { useRouter } from 'next/navigation';
import { FollowUpsPage } from '@/components/follow-ups/FollowUpsPage';

export function FollowUpsClient() {
  const router = useRouter();
  return <FollowUpsPage onSelectLead={(leadId) => router.push(`/leads/${leadId}`)} />;
}
