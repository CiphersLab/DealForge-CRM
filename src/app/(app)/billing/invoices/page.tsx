import { requirePagePermission } from '@/server/page-auth';
import { InvoicesPage } from '@/components/billing/InvoicesPage';

export default async function InvoicesRoutePage() {
  await requirePagePermission('invoices:view');
  return <InvoicesPage />;
}
