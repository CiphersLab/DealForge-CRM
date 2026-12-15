import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getPublicInvoiceByToken } from '@/server/billing';
import { PublicInvoiceView } from '@/components/billing/PublicInvoiceView';
import type { Client, Invoice, InvoiceSettings } from '@/types/crm';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Invoice — Secure View',
  robots: { index: false, follow: false },
};

export default async function PublicInvoicePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const data = await getPublicInvoiceByToken(decodeURIComponent(token));
  if (!data) notFound();

  return (
    <PublicInvoiceView
      invoice={data.invoice as Invoice}
      client={data.client as Client}
      settings={data.settings as InvoiceSettings}
    />
  );
}
