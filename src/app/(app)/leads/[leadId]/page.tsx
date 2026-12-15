import { requirePagePermission } from '@/server/page-auth';
import { LeadDetailClient } from './LeadDetailClient';

export default async function LeadDetailRoutePage({
  params,
}: {
  params: Promise<{ leadId: string }>;
}) {
  await requirePagePermission('leads:view');
  const { leadId } = await params;
  return <LeadDetailClient leadId={decodeURIComponent(leadId)} />;
}
