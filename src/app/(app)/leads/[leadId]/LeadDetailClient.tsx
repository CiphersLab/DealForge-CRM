'use client';

import { useRouter } from 'next/navigation';
import { LeadDetailPage } from '@/components/lead-detail/LeadDetailPage';

export function LeadDetailClient({ leadId }: { leadId: string }) {
  const router = useRouter();
  return <LeadDetailPage leadId={leadId} onBack={() => router.push('/leads')} />;
}
