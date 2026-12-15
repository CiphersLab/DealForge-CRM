import { requirePagePermission } from '@/server/page-auth';
import { BillingOverview } from '@/components/billing/BillingOverview';

export default async function BillingPage() {
  await requirePagePermission(['billing:view', 'invoices:view']);
  return <BillingOverview />;
}
