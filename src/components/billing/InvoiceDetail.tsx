'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCRM } from '@/context/CRMContext';
import { InvoiceDocument } from './InvoiceDocument';
import { invoicePdfService } from '@/services/invoicePdfService';
import { withBasePath } from '@/lib/base-path';
import { effectiveInvoiceSettings } from '@/lib/brand';
import { Modal } from '@/components/common/Modal';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  Mail,
  Pencil,
  Plus,
  Printer,
  Receipt,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  INVOICE_STATUS_STYLES,
  formatDate,
  formatDateInput,
  formatMoney,
  invoiceBalance,
  isInvoiceOverdue,
} from './billingUtils';
import type { PaymentMethod } from '@/types/crm';

const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
  { value: 'CARD', label: 'Card' },
  { value: 'CASH', label: 'Cash' },
  { value: 'OTHER', label: 'Other' },
];

interface EditItemRow {
  description: string;
  quantity: string;
  unitPrice: string;
}

const EditInvoiceModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  invoiceId: string;
  initial: {
    title: string;
    description: string;
    notes: string;
    terms: string;
    issueDate: string;
    dueDate: string;
    discount: number;
    taxRate: number;
    items: { description: string; quantity: number; unitPrice: number }[];
  };
  onSave: (data: Record<string, unknown>) => Promise<void>;
}> = ({ isOpen, onClose, initial, onSave }) => {
  const [title, setTitle] = useState(initial.title);
  const [description, setDescription] = useState(initial.description);
  const [notes, setNotes] = useState(initial.notes);
  const [terms, setTerms] = useState(initial.terms);
  const [issueDate, setIssueDate] = useState(initial.issueDate);
  const [dueDate, setDueDate] = useState(initial.dueDate);
  const [discount, setDiscount] = useState(String(initial.discount));
  const [taxRate, setTaxRate] = useState(String(initial.taxRate));
  const [items, setItems] = useState<EditItemRow[]>(
    initial.items.map((item) => ({
      description: item.description,
      quantity: String(item.quantity),
      unitPrice: String(item.unitPrice),
    }))
  );
  const [busy, setBusy] = useState(false);

  const updateItem = (index: number, patch: Partial<EditItemRow>) => {
    setItems((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    await onSave({
      title,
      description,
      notes,
      terms,
      issueDate,
      dueDate,
      discount: Number(discount) || 0,
      taxRate: Number(taxRate) || 0,
      items: items
        .map((row) => ({
          description: row.description.trim(),
          quantity: Number(row.quantity) || 1,
          unitPrice: Number(row.unitPrice) || 0,
        }))
        .filter((row) => row.description),
    });
    setBusy(false);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Edit Draft Invoice" subtitle="Only draft invoices can be edited" maxWidth="3xl">
      <form onSubmit={handleSave} className="space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Title</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Description</label>
            <input value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Issue Date</label>
              <input type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Due Date</label>
              <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Tax %</label>
              <input type="number" min="0" max="100" step="0.01" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Discount</label>
              <input type="number" min="0" step="0.01" value={discount} onChange={(e) => setDiscount(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
            </div>
          </div>
        </div>

        <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-900">Line Items</span>
            <button
              type="button"
              onClick={() => setItems((prev) => [...prev, { description: '', quantity: '1', unitPrice: '' }])}
              className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add item
            </button>
          </div>
          {items.map((row, index) => (
            <div key={index} className="grid grid-cols-12 gap-2 items-center">
              <input
                value={row.description}
                onChange={(e) => updateItem(index, { description: e.target.value })}
                placeholder="Description"
                className="col-span-12 sm:col-span-6 rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white text-slate-900"
              />
              <input
                type="number"
                min="0"
                step="0.01"
                value={row.quantity}
                onChange={(e) => updateItem(index, { quantity: e.target.value })}
                placeholder="Qty"
                className="col-span-4 sm:col-span-2 rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white text-slate-900"
              />
              <input
                type="number"
                min="0"
                step="0.01"
                value={row.unitPrice}
                onChange={(e) => updateItem(index, { unitPrice: e.target.value })}
                placeholder="Unit price"
                className="col-span-6 sm:col-span-3 rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white text-slate-900"
              />
              <button
                type="button"
                onClick={() => setItems((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)))}
                disabled={items.length <= 1}
                className="col-span-2 sm:col-span-1 justify-self-end p-1.5 text-slate-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Notes</label>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Terms</label>
            <textarea rows={2} value={terms} onChange={(e) => setTerms(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer">
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="px-5 py-2 rounded-xl font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
          >
            {busy ? 'Saving…' : 'Save Draft'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export const InvoiceDetail: React.FC<{ invoiceId: string }> = ({ invoiceId }) => {
  const router = useRouter();
  const {
    invoices,
    clients,
    invoiceSettings,
    brands,
    payments,
    emailLogs,
    billingPlans,
    users,
    can,
    sendInvoice,
    voidInvoice,
    recordPayment,
    updateInvoiceDraft,
  } = useCRM();

  const invoice = invoices.find((inv) => inv.id === invoiceId);
  const client = clients.find((c) => c.id === invoice?.clientId);
  const plan = billingPlans.find((p) => p.id === invoice?.planId);
  const brand = brands.find((b) => b.id === invoice?.brandId);
  const docSettings = effectiveInvoiceSettings(invoiceSettings, brand);
  const invoicePayments = useMemo(
    () =>
      payments
        .filter((p) => p.invoiceId === invoiceId)
        .sort((a, b) => new Date(b.paidAt).getTime() - new Date(a.paidAt).getTime()),
    [payments, invoiceId]
  );
  const logs = useMemo(
    () =>
      emailLogs
        .filter((e) => e.relatedEntityId === invoiceId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [emailLogs, invoiceId]
  );

  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(formatDateInput(new Date()));
  const [payMethod, setPayMethod] = useState<PaymentMethod>('BANK_TRANSFER');
  const [payReference, setPayReference] = useState('');
  const [payNotes, setPayNotes] = useState('');

  useEffect(() => {
    if (invoice) setPayAmount(invoiceBalance(invoice).toFixed(2));
  }, [invoice?.id, invoice?.amountPaid, invoice?.total]);

  if (!invoice || !client) {
    return (
      <div className="p-8 text-center text-slate-500 bg-white rounded-xl border border-slate-200">
        <p className="text-sm font-semibold">Invoice not found or you do not have access to it.</p>
        <button
          onClick={() => router.push('/billing/invoices')}
          className="mt-4 px-4 py-2 text-xs font-bold text-indigo-600 hover:underline cursor-pointer"
        >
          Back to Invoices
        </button>
      </div>
    );
  }

  const balance = invoiceBalance(invoice);
  const overdue = isInvoiceOverdue(invoice);
  const wasDraftOrScheduled = invoice.status === 'DRAFT' || invoice.status === 'SCHEDULED';
  const canSend = can('invoices:send') && !['PAID', 'VOID'].includes(invoice.status);
  const canVoid = can('invoices:manage') && !['PAID', 'VOID'].includes(invoice.status) && invoice.amountPaid <= 0;
  const canEdit = can('invoices:manage') && invoice.status === 'DRAFT';
  const canRecordPayment =
    can('payments:record') && ['SENT', 'PARTIALLY_PAID', 'OVERDUE'].includes(invoice.status) && balance > 0.005;
  const recorderName = (id: string) => users.find((u) => u.id === id)?.name || 'Team member';

  const handleSend = async () => {
    setBusy('send');
    setNotice(null);
    const result = await sendInvoice(invoice.id, { manual: !wasDraftOrScheduled });
    setBusy(null);
    if (!result) return;
    const status = result.email?.status;
    setNotice({
      type: status === 'FAILED' ? 'error' : 'success',
      text:
        status === 'SENT'
          ? wasDraftOrScheduled
            ? 'Invoice issued and emailed to the client.'
            : 'Reminder email sent to the client.'
          : status === 'SKIPPED'
            ? 'Invoice saved, but email was skipped (RESEND_API_KEY missing or client has no billing email).'
            : `Invoice saved, but email failed${result.email?.error ? `: ${result.email.error}` : '.'}`,
    });
  };

  const handleVoid = async () => {
    if (!window.confirm('Void this invoice? This cannot be undone.')) return;
    const reason = window.prompt('Reason for voiding (optional):') || undefined;
    setBusy('void');
    setNotice(null);
    await voidInvoice(invoice.id, reason);
    setBusy(null);
    setNotice({ type: 'success', text: 'Invoice voided.' });
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(payAmount);
    if (!(amount > 0)) {
      setNotice({ type: 'error', text: 'Enter a payment amount greater than zero.' });
      return;
    }
    if (amount > balance + 0.005) {
      setNotice({ type: 'error', text: `Payment cannot exceed the outstanding balance of ${formatMoney(balance, invoice.currency)}.` });
      return;
    }
    setBusy('payment');
    setNotice(null);
    await recordPayment(invoice.id, {
      amount,
      paidAt: payDate || undefined,
      method: payMethod,
      reference: payReference,
      notes: payNotes,
    });
    setBusy(null);
    setPayReference('');
    setPayNotes('');
    setNotice({ type: 'success', text: 'Payment recorded. Receipt email attempted if Resend is configured.' });
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-3 border-b border-slate-200/80">
        <div className="flex items-start gap-3">
          <button
            onClick={() => router.push('/billing/invoices')}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-500 hover:text-slate-900 cursor-pointer"
            title="Back to invoices"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-black text-slate-900 tracking-tight font-mono">{invoice.invoiceNumber}</h2>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  INVOICE_STATUS_STYLES[overdue ? 'OVERDUE' : invoice.status]
                }`}
              >
                {overdue ? 'OVERDUE' : invoice.status.replace('_', ' ')}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {client.companyName} · {invoice.title}
              {plan ? ` · ${plan.name}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => invoicePdfService.downloadInvoicePDF(invoice, client, docSettings)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> PDF
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> Print
          </button>
          {canEdit && (
            <button
              onClick={() => setEditOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" /> Edit Draft
            </button>
          )}
          {canSend && (
            <button
              onClick={handleSend}
              disabled={busy !== null}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-lg shadow-xs cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {busy === 'send'
                ? 'Sending…'
                : invoice.status === 'DRAFT'
                  ? 'Issue & Send Invoice'
                  : invoice.status === 'SCHEDULED'
                    ? 'Send Invoice Now'
                    : 'Send Reminder'}
            </button>
          )}
          {canVoid && (
            <button
              onClick={handleVoid}
              disabled={busy !== null}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 disabled:opacity-60 rounded-lg cursor-pointer"
            >
              <XCircle className="w-3.5 h-3.5" /> Void
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div
          className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
            notice.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {notice.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Document */}
        <div className="xl:col-span-2 print:col-span-3">
          <InvoiceDocument invoice={invoice} client={client} settings={docSettings} />
        </div>

        {/* Side panel */}
        <div className="space-y-4 print:hidden">
          {/* Balance summary */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Receipt className="w-4 h-4 text-indigo-600" /> Payment Summary
            </h3>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between"><span className="text-slate-500">Invoice total</span><span className="font-mono font-semibold text-slate-800">{formatMoney(invoice.total, invoice.currency)}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Amount paid</span><span className="font-mono font-semibold text-emerald-700">{formatMoney(invoice.amountPaid, invoice.currency)}</span></div>
              <div className="flex justify-between border-t border-slate-100 pt-2"><span className="font-bold text-slate-900">Balance due</span><span className="font-mono font-black text-indigo-700">{formatMoney(balance, invoice.currency)}</span></div>
            </div>
            <div className="text-[11px] text-slate-500 space-y-1 pt-2 border-t border-slate-100">
              <div className="flex justify-between"><span>Issue date</span><span>{formatDate(invoice.issueDate)}</span></div>
              <div className="flex justify-between"><span>Due date</span><span className={overdue ? 'text-rose-600 font-semibold' : ''}>{formatDate(invoice.dueDate)}</span></div>
              {invoice.sentAt && <div className="flex justify-between"><span>Last sent</span><span>{formatDate(invoice.sentAt)}</span></div>}
              {invoice.viewedAt && <div className="flex justify-between"><span>Client viewed</span><span>{formatDate(invoice.viewedAt)}</span></div>}
              {invoice.paidAt && <div className="flex justify-between"><span>Paid on</span><span className="text-emerald-700 font-semibold">{formatDate(invoice.paidAt)}</span></div>}
            </div>
            {invoice.publicToken && !['DRAFT', 'VOID'].includes(invoice.status) && (
              <div className="pt-2 border-t border-slate-100">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Client view link</p>
                <a
                  href={withBasePath(`/invoice/${invoice.publicToken}`)}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] font-mono text-indigo-600 hover:underline break-all"
                >
                  /invoice/{invoice.publicToken.slice(0, 12)}…
                </a>
              </div>
            )}
          </div>

          {/* Record payment */}
          {canRecordPayment && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5">
              <h3 className="text-sm font-bold text-slate-900 mb-3">Record Payment</h3>
              <form onSubmit={handleRecordPayment} className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Amount ({invoice.currency})</label>
                    <input
                      type="number"
                      min="0.01"
                      max={balance}
                      step="0.01"
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                      required
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Payment date</label>
                    <input
                      type="date"
                      value={payDate}
                      onChange={(e) => setPayDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-900"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Method</label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-900 bg-white"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Reference</label>
                  <input
                    value={payReference}
                    onChange={(e) => setPayReference(e.target.value)}
                    placeholder="Bank ref / transaction ID"
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Notes</label>
                  <input
                    value={payNotes}
                    onChange={(e) => setPayNotes(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-900"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy !== null}
                  className="w-full py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                >
                  {busy === 'payment' ? 'Recording…' : 'Record Payment'}
                </button>
                <p className="text-[11px] text-slate-400">
                  Partial payments are supported. Invoice status updates automatically.
                </p>
              </form>
            </div>
          )}

          {/* Payment history */}
          {invoicePayments.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5">
              <h3 className="text-sm font-bold text-slate-900 mb-3">Payment History</h3>
              <div className="space-y-2">
                {invoicePayments.map((p) => (
                  <div key={p.id} className="p-2.5 rounded-xl border border-slate-100 bg-slate-50/60 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-emerald-700">
                        {formatMoney(p.amount, p.currency)}
                      </span>
                      <span className="text-[11px] text-slate-500">{formatDate(p.paidAt)}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {p.method.replace('_', ' ')}
                      {p.reference ? ` · ${p.reference}` : ''} · {recorderName(p.recordedById)}
                    </div>
                    {p.notes && <div className="text-[11px] text-slate-400 mt-0.5">{p.notes}</div>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Email delivery log */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-3">
              <Mail className="w-4 h-4 text-indigo-600" /> Email Delivery
            </h3>
            {logs.length === 0 ? (
              <p className="text-xs text-slate-400">
                No emails sent for this invoice yet. Configure <code className="font-mono">RESEND_API_KEY</code> to deliver invoice emails and reminders.
              </p>
            ) : (
              <div className="space-y-2">
                {logs.map((log) => (
                  <div key={log.id} className="p-2.5 rounded-xl border border-slate-100 text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-800 truncate">{log.subject}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                          log.status === 'SENT'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : log.status === 'FAILED'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                      >
                        {log.status}
                      </span>
                    </div>
                    <div className="text-slate-400 mt-0.5">
                      To {log.to} · {formatDate(log.createdAt)}
                    </div>
                    {log.error && <div className="text-rose-600 mt-1">{log.error}</div>}
                  </div>
                ))}
              </div>
            )}
          </div>

          {plan && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 text-xs">
              <h3 className="text-sm font-bold text-slate-900 mb-2">Linked Plan</h3>
              <p className="font-semibold text-slate-800">{plan.name}</p>
              <button
                onClick={() => router.push(`/billing/plans/${plan.id}`)}
                className="mt-2 text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
              >
                Open billing plan →
              </button>
            </div>
          )}
        </div>
      </div>

      {canEdit && editOpen && (
        <EditInvoiceModal
          isOpen={editOpen}
          onClose={() => setEditOpen(false)}
          invoiceId={invoice.id}
          initial={{
            title: invoice.title,
            description: invoice.description,
            notes: invoice.notes,
            terms: invoice.terms,
            issueDate: formatDateInput(invoice.issueDate),
            dueDate: formatDateInput(invoice.dueDate),
            discount: invoice.discount,
            taxRate: invoice.taxRate,
            items: (invoice.items || []).map((item) => ({
              description: item.description,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
            })),
          }}
          onSave={async (data) => {
            const prevStatus = invoice.status;
            await updateInvoiceDraft(invoiceId, data);
            if (prevStatus === invoice.status) {
              setNotice({ type: 'success', text: 'Draft invoice updated.' });
            }
          }}
        />
      )}
    </div>
  );
};
