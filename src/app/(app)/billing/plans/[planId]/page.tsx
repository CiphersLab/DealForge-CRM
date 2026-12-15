import { requirePagePermission } from '@/server/page-auth';
import { BillingPlanDetail } from '@/components/billing/BillingPlanDetail';

export default async function BillingPlanDetailPage({
  params,
}: {
  params: Promise<{ planId: string }>;
}) {
  await requirePagePermission('billing:view');
  const { planId } = await params;
  return <BillingPlanDetail planId={decodeURIComponent(planId)} />;
}
