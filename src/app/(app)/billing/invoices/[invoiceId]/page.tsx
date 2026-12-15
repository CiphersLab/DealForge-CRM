import { requirePagePermission } from '@/server/page-auth';
import { InvoiceDetail } from '@/components/billing/InvoiceDetail';

export default async function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ invoiceId: string }>;
}) {
  await requirePagePermission('invoices:view');
  const { invoiceId } = await params;
  return <InvoiceDetail invoiceId={decodeURIComponent(invoiceId)} />;
}
