'use client';

import { useRouter } from 'next/navigation';
import { ProposalsPage } from '@/components/proposals/ProposalsPage';

export function ProposalsClient() {
  const router = useRouter();
  return <ProposalsPage onSelectLead={(leadId) => router.push(`/leads/${leadId}`)} />;
}
