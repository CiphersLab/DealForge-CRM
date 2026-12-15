'use client';

import { useRouter } from 'next/navigation';
import { LeadList } from '@/components/leads/LeadList';

export function LeadsClient() {
  const router = useRouter();
  return <LeadList onSelectLead={(leadId) => router.push(`/leads/${leadId}`)} />;
}
