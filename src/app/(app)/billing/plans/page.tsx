import { requirePagePermission } from '@/server/page-auth';
import { BillingPlansPage } from '@/components/billing/BillingPlansPage';

export default async function BillingPlansRoutePage() {
  await requirePagePermission('billing:view');
  return <BillingPlansPage />;
}
