'use client';

import React from 'react';
import type { Client, Invoice, InvoiceSettings } from '@/types/crm';
import { formatDate, formatMoney, invoiceBalance } from './billingUtils';

export const InvoiceDocument: React.FC<{
  invoice: Invoice;
  client: Client;
  settings: InvoiceSettings;
}> = ({ invoice, client, settings }) => {
  const balance = invoiceBalance(invoice);
  const itemRows = invoice.items || [];

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden text-slate-900">
      {/* Header */}
      <div className="bg-slate-900 text-white px-7 py-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center text-white text-xs font-black">
              N
            </span>
            <span className="font-extrabold text-base tracking-tight">{settings.companyName || 'DealForge Digital Solutions'}</span>
          </div>
          <p className="text-[11px] text-slate-300 mt-2 whitespace-pre-line">{settings.companyAddress}</p>
          <p className="text-[11px] text-slate-400 mt-1">
            {[settings.companyEmail, settings.companyPhone].filter(Boolean).join(' · ')}
          </p>
        </div>
        <div className="sm:text-right">
          <div className="text-2xl font-black tracking-tight">INVOICE</div>
          <div className="text-xs font-mono text-indigo-300 mt-1">{invoice.invoiceNumber}</div>
          <div className="text-[11px] text-slate-400 mt-1">{invoice.status.replace(/_/g, ' ')}</div>
        </div>
      </div>

      {/* Bill to + meta */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 px-7 py-6 border-b border-slate-100">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Bill To</p>
          <p className="text-sm font-extrabold text-slate-900">{client.companyName}</p>
          <p className="text-xs text-slate-600 mt-0.5">{client.name}</p>
          <p className="text-xs text-slate-500 mt-1 whitespace-pre-line">{client.billingAddress || client.city}</p>
          <p className="text-xs text-slate-500">{client.billingEmail || client.email}</p>
          {client.taxId && <p className="text-xs text-slate-500 mt-0.5">Tax ID: {client.taxId}</p>}
        </div>
        <div className="sm:text-right space-y-1.5 text-xs">
          <div className="flex sm:justify-end gap-6">
            <span className="text-slate-400">Issue date</span>
            <span className="font-semibold text-slate-800 w-28 text-right">{formatDate(invoice.issueDate)}</span>
          </div>
          <div className="flex sm:justify-end gap-6">
            <span className="text-slate-400">Due date</span>
            <span className="font-semibold text-slate-800 w-28 text-right">{formatDate(invoice.dueDate)}</span>
          </div>
          <div className="flex sm:justify-end gap-6">
            <span className="text-slate-400">Currency</span>
            <span className="font-semibold text-slate-800 w-28 text-right">{invoice.currency}</span>
          </div>
          {invoice.periodStart && invoice.periodEnd && (
            <div className="flex sm:justify-end gap-6">
              <span className="text-slate-400">Service period</span>
              <span className="font-semibold text-slate-800 w-28 text-right">
                {formatDate(invoice.periodStart)} – {formatDate(invoice.periodEnd)}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Title/description */}
      <div className="px-7 pt-6">
        <h3 className="text-base font-bold text-slate-900">{invoice.title || `Invoice ${invoice.invoiceNumber}`}</h3>
        {invoice.description && <p className="text-xs text-slate-500 mt-1 leading-relaxed">{invoice.description}</p>}
      </div>

      {/* Line items */}
      <div className="px-7 py-5">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-500">
                <th className="py-2.5 px-3 font-semibold rounded-l-lg">Description</th>
                <th className="py-2.5 px-3 font-semibold text-right w-16">Qty</th>
                <th className="py-2.5 px-3 font-semibold text-right w-28">Unit Price</th>
                <th className="py-2.5 px-3 font-semibold text-right w-28 rounded-r-lg">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {itemRows.map((item, index) => (
                <tr key={index}>
                  <td className="py-3 px-3 text-slate-800 font-medium whitespace-pre-wrap">{item.description}</td>
                  <td className="py-3 px-3 text-right text-slate-600">{item.quantity}</td>
                  <td className="py-3 px-3 text-right text-slate-600">{formatMoney(item.unitPrice, invoice.currency)}</td>
                  <td className="py-3 px-3 text-right font-semibold text-slate-900">{formatMoney(item.amount, invoice.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="mt-4 flex justify-end">
          <div className="w-full sm:w-72 space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-medium text-slate-800">{formatMoney(invoice.subtotal, invoice.currency)}</span>
            </div>
            {invoice.discount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount</span>
                <span>-{formatMoney(invoice.discount, invoice.currency)}</span>
              </div>
            )}
            {invoice.tax > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Tax{invoice.taxRate ? ` (${invoice.taxRate}%)` : ''}</span>
                <span className="font-medium text-slate-800">{formatMoney(invoice.tax, invoice.currency)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm font-bold text-slate-900">
              <span>Invoice Total</span>
              <span>{formatMoney(invoice.total, invoice.currency)}</span>
            </div>
            {invoice.amountPaid > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Amount paid</span>
                <span>-{formatMoney(invoice.amountPaid, invoice.currency)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm font-black text-indigo-700">
              <span>Balance Due</span>
              <span>{formatMoney(balance, invoice.currency)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Notes, terms and payment instructions */}
      <div className="px-7 pb-7 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 text-xs">
          <p className="font-bold text-slate-900 mb-1.5">Payment Instructions</p>
          <p className="text-slate-600 whitespace-pre-line leading-relaxed">{settings.bankDetails}</p>
          {invoice.notes && (
            <>
              <p className="font-bold text-slate-900 mt-3 mb-1">Notes</p>
              <p className="text-slate-600 whitespace-pre-line leading-relaxed">{invoice.notes}</p>
            </>
          )}
        </div>
        <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 text-xs">
          <p className="font-bold text-slate-900 mb-1.5">Terms</p>
          <p className="text-slate-600 whitespace-pre-line leading-relaxed">
            {invoice.terms || settings.defaultTerms}
          </p>
          <p className="text-[11px] text-slate-400 mt-4">{settings.footerNote}</p>
          {settings.taxId && <p className="text-[11px] text-slate-400 mt-1">Tax ID: {settings.taxId}</p>}
        </div>
      </div>
    </div>
  );
};
