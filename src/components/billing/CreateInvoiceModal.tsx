'use client';

import React, { useMemo, useState } from 'react';
import { useCRM } from '@/context/CRMContext';
import { Modal } from '@/components/common/Modal';
import { AlertCircle, Plus, Trash2 } from 'lucide-react';
import { addDaysInput, formatMoney, todayInput } from './billingUtils';

interface ItemRow {
  description: string;
  quantity: string;
  unitPrice: string;
}

const CURRENCIES = ['USD', 'EUR', 'GBP', 'AED', 'SGD', 'INR', 'CAD', 'AUD'];

export const CreateInvoiceModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onCreated: (invoiceId: string) => void;
}> = ({ isOpen, onClose, onCreated }) => {
  const { clients, proposals, invoiceSettings, createInvoice } = useCRM();
  const [mode, setMode] = useState<'MANUAL' | 'PROPOSAL'>('MANUAL');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [clientId, setClientId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [currency, setCurrency] = useState(invoiceSettings.defaultCurrency || 'USD');
  const [issueDate, setIssueDate] = useState(todayInput());
  const [dueDate, setDueDate] = useState(addDaysInput(invoiceSettings.defaultDueDays || 15));
  const [taxRate, setTaxRate] = useState(String(invoiceSettings.defaultTaxRate || 0));
  const [discount, setDiscount] = useState('0');
  const [notes, setNotes] = useState('');
  const [terms, setTerms] = useState(invoiceSettings.defaultTerms || '');
  const [items, setItems] = useState<ItemRow[]>([{ description: '', quantity: '1', unitPrice: '' }]);

  const [proposalId, setProposalId] = useState('');
  const [proposalIssueDate, setProposalIssueDate] = useState(todayInput());
  const [proposalDueDate, setProposalDueDate] = useState(addDaysInput(invoiceSettings.defaultDueDays || 15));
  const [proposalNotes, setProposalNotes] = useState('');

  const totals = useMemo(() => {
    const subtotal = items.reduce(
      (sum, row) => sum + (Number(row.quantity) || 0) * (Number(row.unitPrice) || 0),
      0
    );
    const disc = Math.min(subtotal, Math.max(0, Number(discount) || 0));
    const rate = Math.min(100, Math.max(0, Number(taxRate) || 0));
    const tax = Math.round((subtotal - disc) * rate) / 100;
    return { subtotal, discount: disc, tax, total: subtotal - disc + tax };
  }, [items, discount, taxRate]);

  const reset = () => {
    setMode('MANUAL');
    setError(null);
    setSubmitting(false);
    setClientId('');
    setTitle('');
    setDescription('');
    setCurrency(invoiceSettings.defaultCurrency || 'USD');
    setIssueDate(todayInput());
    setDueDate(addDaysInput(invoiceSettings.defaultDueDays || 15));
    setTaxRate(String(invoiceSettings.defaultTaxRate || 0));
    setDiscount('0');
    setNotes('');
    setTerms(invoiceSettings.defaultTerms || '');
    setItems([{ description: '', quantity: '1', unitPrice: '' }]);
    setProposalId('');
    setProposalIssueDate(todayInput());
    setProposalDueDate(addDaysInput(invoiceSettings.defaultDueDays || 15));
    setProposalNotes('');
  };

  const close = () => {
    if (submitting) return;
    reset();
    onClose();
  };

  const updateItem = (index: number, patch: Partial<ItemRow>) => {
    setItems((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    let payload: Record<string, unknown>;
    if (mode === 'PROPOSAL') {
      if (!proposalId) {
        setError('Select a proposal.');
        return;
      }
      payload = {
        fromProposalId: proposalId,
        issueDate: proposalIssueDate || undefined,
        dueDate: proposalDueDate || undefined,
        notes: proposalNotes || undefined,
      };
    } else {
      if (!clientId) {
        setError('Select a client.');
        return;
      }
      const cleanItems = items
        .map((row) => ({
          description: row.description.trim(),
          quantity: Number(row.quantity) || 1,
          unitPrice: Number(row.unitPrice) || 0,
        }))
        .filter((row) => row.description && row.unitPrice >= 0);
      if (cleanItems.length === 0 || totals.total <= 0) {
        setError('Add at least one line item with a description and a positive amount.');
        return;
      }
      payload = {
        clientId,
        title: title.trim() || undefined,
        description,
        currency,
        issueDate,
        dueDate,
        taxRate: Number(taxRate) || 0,
        discount: Number(discount) || 0,
        notes,
        terms,
        items: cleanItems,
      };
    }

    setSubmitting(true);
    const invoice = await createInvoice(payload);
    setSubmitting(false);
    if (!invoice) return;
    const createdId = invoice.id;
    reset();
    onCreated(createdId);
  };

  const selectedProposal = proposals.find((p) => p.id === proposalId);
  const clientName = (id: string) => clients.find((c) => c.id === id)?.companyName || 'Unknown client';

  return (
    <Modal
      isOpen={isOpen}
      onClose={close}
      title="Create Invoice"
      subtitle="Create a manual draft invoice or generate one from an existing proposal"
      maxWidth="3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5 text-xs">
        {error && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
          {(['MANUAL', 'PROPOSAL'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                mode === m ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {m === 'MANUAL' ? 'Manual Invoice' : 'From Proposal'}
            </button>
          ))}
        </div>

        {mode === 'PROPOSAL' ? (
          <div className="space-y-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Proposal *</label>
              <select
                required
                value={proposalId}
                onChange={(e) => setProposalId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 bg-white"
              >
                <option value="">Select proposal…</option>
                {proposals.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.proposalNumber} — {clientName(p.clientId)} — {p.title} ({p.total.toLocaleString()} {p.currency})
                  </option>
                ))}
              </select>
            </div>
            {selectedProposal && (
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 grid grid-cols-3 gap-3">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Client</div>
                  <div className="font-semibold text-slate-800 mt-0.5">{clientName(selectedProposal.clientId)}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Proposal Total</div>
                  <div className="font-mono font-bold text-slate-900 mt-0.5">
                    {formatMoney(selectedProposal.total, selectedProposal.currency)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Status</div>
                  <div className="font-semibold text-slate-800 mt-0.5">{selectedProposal.status}</div>
                </div>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Issue Date</label>
                <input
                  type="date"
                  value={proposalIssueDate}
                  onChange={(e) => setProposalIssueDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Due Date</label>
                <input
                  type="date"
                  value={proposalDueDate}
                  onChange={(e) => setProposalDueDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Notes (optional)</label>
              <textarea
                rows={2}
                value={proposalNotes}
                onChange={(e) => setProposalNotes(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900"
                placeholder="Purchase order, milestone reference…"
              />
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Client *</label>
                <select
                  required
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 bg-white"
                >
                  <option value="">Select client…</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.companyName} — {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Invoice Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Website Development — Phase 1"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Description (optional)</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Currency</label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 bg-white"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Issue Date</label>
                <input
                  type="date"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Due Date</label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tax %</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={taxRate}
                    onChange={(e) => setTaxRate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-2 py-2 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Discount</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-2 py-2 text-slate-900"
                  />
                </div>
              </div>
            </div>

            {/* Line items */}
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="font-bold text-slate-900">Line Items</p>
                <button
                  type="button"
                  onClick={() => setItems((prev) => [...prev, { description: '', quantity: '1', unitPrice: '' }])}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add item
                </button>
              </div>
              {items.map((row, index) => (
                <div key={index} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    value={row.description}
                    onChange={(e) => updateItem(index, { description: e.target.value })}
                    placeholder="Description of work or service"
                    className="col-span-12 sm:col-span-6 rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-900 bg-white"
                  />
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={row.quantity}
                    onChange={(e) => updateItem(index, { quantity: e.target.value })}
                    placeholder="Qty"
                    className="col-span-4 sm:col-span-2 rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-900 bg-white"
                  />
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={row.unitPrice}
                    onChange={(e) => updateItem(index, { unitPrice: e.target.value })}
                    placeholder="Unit price"
                    className="col-span-6 sm:col-span-3 rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-900 bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setItems((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)))}
                    disabled={items.length <= 1}
                    className="col-span-2 sm:col-span-1 justify-self-end p-1.5 text-slate-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                    title="Remove item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              <div className="flex flex-col items-end gap-1 pt-2 border-t border-slate-200 text-xs">
                <div className="flex justify-between w-full sm:w-64"><span className="text-slate-500">Subtotal</span><span className="font-mono font-semibold text-slate-800">{formatMoney(totals.subtotal, currency)}</span></div>
                {totals.discount > 0 && <div className="flex justify-between w-full sm:w-64"><span className="text-slate-500">Discount</span><span className="font-mono text-emerald-700">-{formatMoney(totals.discount, currency)}</span></div>}
                {totals.tax > 0 && <div className="flex justify-between w-full sm:w-64"><span className="text-slate-500">Tax</span><span className="font-mono text-slate-800">{formatMoney(totals.tax, currency)}</span></div>}
                <div className="flex justify-between w-full sm:w-64 pt-1 border-t border-slate-200"><span className="font-bold text-slate-900">Total</span><span className="font-mono font-black text-indigo-700">{formatMoney(totals.total, currency)}</span></div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Notes (visible on invoice)</label>
                <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Terms</label>
                <textarea rows={2} value={terms} onChange={(e) => setTerms(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
              </div>
            </div>
          </>
        )}

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
          <button type="button" onClick={close} disabled={submitting} className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer">
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
          >
            {submitting ? 'Creating…' : mode === 'PROPOSAL' ? 'Create Draft Invoice from Proposal' : 'Create Draft Invoice'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
