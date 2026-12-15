'use client';

import React from 'react';
import type { Client, Invoice, InvoiceSettings } from '@/types/crm';
import { InvoiceDocument } from '@/components/billing/InvoiceDocument';
import { invoicePdfService } from '@/services/invoicePdfService';
import { Download, Printer, ShieldCheck } from 'lucide-react';

export const PublicInvoiceView: React.FC<{
  invoice: Invoice;
  client: Client;
  settings: InvoiceSettings;
}> = ({ invoice, client, settings }) => {
  return (
    <div className="min-h-screen bg-slate-100 py-8 px-4 print:bg-white print:p-0">
      <div className="max-w-4xl mx-auto space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-2 text-slate-700">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900">{settings.companyName}</div>
              <div className="text-[11px] text-slate-500">Secure invoice view · {invoice.invoiceNumber}</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
            <button
              onClick={() => invoicePdfService.downloadInvoicePDF(invoice, client, settings)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Download PDF
            </button>
          </div>
        </div>

        <InvoiceDocument invoice={invoice} client={client} settings={settings} />

        <p className="text-center text-[11px] text-slate-400 print:hidden">
          Need help with this invoice? Contact {settings.companyEmail}
          {settings.companyPhone ? ` · ${settings.companyPhone}` : ''}
        </p>
      </div>
    </div>
  );
};
