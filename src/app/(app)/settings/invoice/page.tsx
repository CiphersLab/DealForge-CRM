import { requirePagePermission } from '@/server/page-auth';
import { InvoiceSettingsPage } from '@/components/billing/InvoiceSettingsPage';

export default async function InvoiceSettingsRoutePage() {
  await requirePagePermission('invoice-settings:manage');
  return <InvoiceSettingsPage />;
}
