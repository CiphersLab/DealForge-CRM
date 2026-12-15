'use client';

import { useRouter } from 'next/navigation';
import { useCRM } from '@/context/CRMContext';
import { LeadKanban } from '@/components/leads/LeadKanban';

export function PipelineClient() {
  const router = useRouter();
  const { setAddLeadModalOpen } = useCRM();
  return (
    <LeadKanban
      onSelectLead={(leadId) => router.push(`/leads/${leadId}`)}
      onOpenAddLead={() => setAddLeadModalOpen(true)}
    />
  );
}
