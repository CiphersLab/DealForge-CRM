'use client';

import React, { useMemo, useState } from 'react';
import { useCRM } from '@/context/CRMContext';
import { Modal } from '@/components/common/Modal';
import { Plus, Trash2, AlertCircle } from 'lucide-react';
import { addDaysInput, formatMoney, todayInput } from './billingUtils';
import type { BillingType } from '@/types/crm';

interface ScheduleRow {
  title: string;
  description: string;
  amount: string;
  dueDate: string;
}

const CURRENCIES = ['USD', 'EUR', 'GBP', 'AED', 'SGD', 'INR', 'CAD', 'AUD'];

export const CreatePlanModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onCreated: (planId: string) => void;
}> = ({ isOpen, onClose, onCreated }) => {
  const { clients, leads, invoiceSettings, createBillingPlan } = useCRM();

  const [type, setType] = useState<BillingType>('RECURRING');
  const [name, setName] = useState('');
  const [clientId, setClientId] = useState('');
  const [leadId, setLeadId] = useState('');
  const [currency, setCurrency] = useState(invoiceSettings.defaultCurrency || 'USD');
  const [startDate, setStartDate] = useState(todayInput());
  const [endDate, setEndDate] = useState('');
  const [interval, setInterval] = useState<'MONTHLY' | 'QUARTERLY' | 'YEARLY'>('MONTHLY');
  const [autoRenew, setAutoRenew] = useState(true);
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const defaultTranches: ScheduleRow[] = [
    { title: 'Tranche 1 — Kickoff', description: '', amount: '', dueDate: todayInput() },
    { title: 'Tranche 2 — Midpoint', description: '', amount: '', dueDate: addDaysInput(30) },
    { title: 'Tranche 3 — Delivery', description: '', amount: '', dueDate: addDaysInput(60) },
  ];
  const defaultMilestones: ScheduleRow[] = [
    { title: 'Discovery & Blueprint', description: 'Requirements, architecture and UX blueprint.', amount: '', dueDate: addDaysInput(14) },
    { title: 'Core Build', description: 'Core implementation, integrations and QA.', amount: '', dueDate: addDaysInput(45) },
    { title: 'Launch & Handover', description: 'Deployment, training and final handover.', amount: '', dueDate: addDaysInput(75) },
  ];

  const [tranches, setTranches] = useState<ScheduleRow[]>(defaultTranches);
  const [milestones, setMilestones] = useState<ScheduleRow[]>(defaultMilestones);

  const clientLeads = useMemo(() => leads.filter((l) => l.clientId === clientId), [leads, clientId]);
  const rows = type === 'INSTALLMENTS' ? tranches : milestones;
  const rowsTotal = (type === 'INSTALLMENTS' ? tranches : milestones).reduce(
    (sum, row) => sum + (Number(row.amount) || 0),
    0
  );

  const reset = () => {
    setType('RECURRING');
    setName('');
    setClientId('');
    setLeadId('');
    setCurrency(invoiceSettings.defaultCurrency || 'USD');
    setStartDate(todayInput());
    setEndDate('');
    setInterval('MONTHLY');
    setAutoRenew(true);
    setAmount('');
    setNotes('');
    setTranches(defaultTranches.map((row) => ({ ...row })));
    setMilestones(defaultMilestones.map((row) => ({ ...row })));
    setError(null);
    setSubmitting(false);
  };

  const close = () => {
    if (submitting) return;
    reset();
    onClose();
  };

  const updateRow = (kind: 'tranches' | 'milestones', index: number, patch: Partial<ScheduleRow>) => {
    const setter = kind === 'tranches' ? setTranches : setMilestones;
    setter((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  const addRow = (kind: 'tranches' | 'milestones') => {
    const setter = kind === 'tranches' ? setTranches : setMilestones;
    setter((prev) => [
      ...prev,
      {
        title: `${kind === 'tranches' ? 'Tranche' : 'Milestone'} ${prev.length + 1}`,
        description: '',
        amount: '',
        dueDate: addDaysInput(30 * (prev.length + 1)),
      },
    ]);
  };

  const removeRow = (kind: 'tranches' | 'milestones', index: number) => {
    const setter = kind === 'tranches' ? setTranches : setMilestones;
    setter((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!clientId) {
      setError('Please select a client.');
      return;
    }
    const payload: Record<string, unknown> = {
      type,
      name: name.trim() || undefined,
      clientId,
      leadId: leadId || undefined,
      currency,
      startDate,
      notes,
    };

    if (type === 'RECURRING') {
      const value = Number(amount);
      if (!(value > 0)) {
        setError('Enter a recurring amount greater than zero.');
        return;
      }
      payload.totalValue = value;
      payload.interval = interval;
      payload.endDate = endDate || undefined;
      payload.autoRenew = endDate ? autoRenew : true;
      payload.billingDay = new Date(`${startDate}T00:00:00Z`).getUTCDate();
    } else {
      const schedule = type === 'INSTALLMENTS' ? tranches : milestones;
      const parsed = schedule.map((row, index) => ({
        title: row.title.trim() || `${type === 'INSTALLMENTS' ? 'Tranche' : 'Milestone'} ${index + 1}`,
        description: row.description,
        amount: Number(row.amount),
        dueDate: row.dueDate,
      }));
      if (parsed.some((row) => !(row.amount > 0) || !row.dueDate)) {
        setError('Every schedule row needs an amount greater than zero and a due date.');
        return;
      }
      if (type === 'INSTALLMENTS') payload.installments = parsed;
      else payload.milestones = parsed;
    }

    setSubmitting(true);
    const plan = await createBillingPlan(payload);
    setSubmitting(false);
    if (!plan) return; // API error banner is shown by CRMContext.
    const createdId = plan.id;
    reset();
    onCreated(createdId);
  };

  const typeOptions: { value: BillingType; label: string; hint: string }[] = [
    { value: 'RECURRING', label: 'Recurring Subscription', hint: 'Fixed monthly/quarterly/yearly fee with automatic invoices' },
    { value: 'INSTALLMENTS', label: 'Installments / Tranches', hint: 'Split a contract value into scheduled tranches' },
    { value: 'MILESTONE', label: 'Milestones', hint: 'Invoice each milestone when it is completed and approved' },
  ];

  return (
    <Modal
      isOpen={isOpen}
      onClose={close}
      title="Create Billing Plan"
      subtitle="Set up recurring fees, installment tranches or milestone-based billing"
      maxWidth="3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5 text-xs">
        {error && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Plan type */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {typeOptions.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setType(opt.value)}
              className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                type === opt.value
                  ? 'border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500'
                  : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="font-bold text-slate-900">{opt.label}</div>
              <div className="text-[11px] text-slate-500 mt-1 leading-relaxed">{opt.hint}</div>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Client *</label>
            <select
              required
              value={clientId}
              onChange={(e) => {
                setClientId(e.target.value);
                setLeadId('');
              }}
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
            <label className="block font-semibold text-slate-700 mb-1">Linked Lead (optional)</label>
            <select
              value={leadId}
              onChange={(e) => setLeadId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 bg-white"
            >
              <option value="">No linked lead</option>
              {clientLeads.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.leadNumber} — {l.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Plan Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Monthly Retainer or Website Build"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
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
              <label className="block font-semibold text-slate-700 mb-1">Start Date</label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900"
              />
            </div>
          </div>
        </div>

        {type === 'RECURRING' && (
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Amount per Cycle *</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="4500"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 bg-white"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Billing Interval</label>
                <select
                  value={interval}
                  onChange={(e) => setInterval(e.target.value as 'MONTHLY' | 'QUARTERLY' | 'YEARLY')}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 bg-white"
                >
                  <option value="MONTHLY">Monthly</option>
                  <option value="QUARTERLY">Quarterly</option>
                  <option value="YEARLY">Yearly</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">End Date (optional)</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 bg-white"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={endDate ? autoRenew : true}
                disabled={Boolean(endDate)}
                onChange={(e) => setAutoRenew(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>
                Renewable plan — invoices are generated automatically every {interval.toLowerCase()} until cancelled
                {endDate ? ` (or until ${endDate})` : !autoRenew ? ' (max 12 cycles if no end date)' : ''}.
              </span>
            </label>
            <p className="text-[11px] text-slate-500">
              The first invoice is scheduled on the start date with {invoiceSettings.defaultDueDays} days to pay.
            </p>
          </div>
        )}

        {(type === 'INSTALLMENTS' || type === 'MILESTONE') && (
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-bold text-slate-900">
                  {type === 'INSTALLMENTS' ? 'Payment Tranches' : 'Project Milestones'}
                </p>
                <p className="text-[11px] text-slate-500">
                  {type === 'INSTALLMENTS'
                    ? 'Invoices are pre-scheduled for each tranche (issued 7 days before its due date).'
                    : 'Invoices are generated when a milestone is completed and approved.'}
                </p>
              </div>
              <span className="font-mono tabular-nums font-bold text-slate-900">
                Total: {formatMoney(rowsTotal, currency)}
              </span>
            </div>

            <div className="space-y-2.5">
              {(type === 'INSTALLMENTS' ? tranches : milestones).map((row, index) => (
                <div key={index} className="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
                  <div className="grid grid-cols-12 gap-2 items-start">
                    <input
                      type="text"
                      value={row.title}
                      onChange={(e) =>
                        updateRow(type === 'INSTALLMENTS' ? 'tranches' : 'milestones', index, { title: e.target.value })
                      }
                      placeholder="Title"
                      className="col-span-12 sm:col-span-5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-900"
                    />
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={row.amount}
                      onChange={(e) =>
                        updateRow(type === 'INSTALLMENTS' ? 'tranches' : 'milestones', index, { amount: e.target.value })
                      }
                      placeholder="Amount"
                      className="col-span-6 sm:col-span-3 rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-900"
                    />
                    <input
                      type="date"
                      value={row.dueDate}
                      onChange={(e) =>
                        updateRow(type === 'INSTALLMENTS' ? 'tranches' : 'milestones', index, { dueDate: e.target.value })
                      }
                      className="col-span-6 sm:col-span-3 rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => removeRow(type === 'INSTALLMENTS' ? 'tranches' : 'milestones', index)}
                      disabled={(type === 'INSTALLMENTS' ? tranches : milestones).length <= 1}
                      className="col-span-12 sm:col-span-1 justify-self-end p-1.5 text-slate-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                      title="Remove row"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  {type === 'MILESTONE' && (
                    <input
                      type="text"
                      value={row.description}
                      onChange={(e) => updateRow('milestones', index, { description: e.target.value })}
                      placeholder="Milestone description (optional)"
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-700"
                    />
                  )}
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => addRow(type === 'INSTALLMENTS' ? 'tranches' : 'milestones')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add {type === 'INSTALLMENTS' ? 'tranche' : 'milestone'}</span>
            </button>
          </div>
        )}

        <div>
          <label className="block font-semibold text-slate-700 mb-1">Internal Notes (optional)</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900"
            placeholder="Contract terms, PO number, special arrangements…"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={close}
            disabled={submitting}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
          >
            {submitting ? 'Creating…' : type === 'RECURRING' ? 'Create & Schedule First Invoice' : type === 'INSTALLMENTS' ? 'Create Plan & Schedule Invoices' : 'Create Plan & Milestones'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
