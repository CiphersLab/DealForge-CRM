'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCRM } from '@/context/CRMContext';
import { CreatePlanModal } from './CreatePlanModal';
import { Plus, Repeat, CalendarClock, ArrowRight } from 'lucide-react';
import {
  BILLING_STATUS_STYLES,
  formatDate,
  formatMoney,
  intervalLabel,
  invoiceBalance,
} from './billingUtils';

export const BillingPlansPage: React.FC = () => {
  const router = useRouter();
  const { billingPlans, milestones, invoices, clients, leads, brands, developers, can } = useCRM();
  const [modalOpen, setModalOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [brandFilter, setBrandFilter] = useState('ALL');
  const [developerFilter, setDeveloperFilter] = useState('ALL');

  const clientName = (id: string) => clients.find((c) => c.id === id)?.companyName || 'Unknown client';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return billingPlans.filter((plan) => {
      if (statusFilter !== 'ALL' && plan.status !== statusFilter) return false;
      const client = clients.find((c) => c.id === plan.clientId);
      if (brandFilter !== 'ALL' && (plan.brandId || client?.brandId) !== brandFilter) return false;
      if (developerFilter !== 'ALL' && client?.developerId !== developerFilter) return false;
      if (!q) return true;
      return (
        plan.name.toLowerCase().includes(q) ||
        clientName(plan.clientId).toLowerCase().includes(q)
      );
    });
  }, [billingPlans, statusFilter, brandFilter, developerFilter, search, clients]);

  const totals = useMemo(() => {
    const active = billingPlans.filter((p) => p.status === 'ACTIVE');
    return {
      active: active.length,
      recurring: active.filter((p) => p.type === 'RECURRING').length,
      milestone: active.filter((p) => p.type === 'MILESTONE').length,
      installments: active.filter((p) => p.type === 'INSTALLMENTS').length,
    };
  }, [billingPlans]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div>
          <h2 className="text-xl font-black text-slate-900 tracking-tight">Plans &amp; Subscriptions</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Recurring retainers, installment tranches and milestone-based billing schedules
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => router.push('/billing/invoices')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
          >
            <span>Invoices</span>
          </button>
          {can('billing:manage') && (
            <button
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg shadow-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Billing Plan</span>
            </button>
          )}
        </div>
      </div>

      {/* Summary + filters */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
            <Repeat className="w-3 h-3" /> {totals.active} active
          </span>
          <span className="px-2.5 py-1 rounded-full bg-slate-50 text-slate-600 border border-slate-200">
            {totals.recurring} recurring
          </span>
          <span className="px-2.5 py-1 rounded-full bg-slate-50 text-slate-600 border border-slate-200">
            {totals.installments} installment plans
          </span>
          <span className="px-2.5 py-1 rounded-full bg-slate-50 text-slate-600 border border-slate-200">
            {totals.milestone} milestone plans
          </span>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search plan or client…"
            className="text-xs rounded-lg border border-slate-200 px-3 py-1.5 text-slate-800 w-full sm:w-56"
          />
          <select
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            className="text-xs rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-700 bg-white"
          >
            <option value="ALL">All Brands</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
          <select
            value={developerFilter}
            onChange={(e) => setDeveloperFilter(e.target.value)}
            className="text-xs rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-700 bg-white"
          >
            <option value="ALL">All Developers</option>
            {developers.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-700 bg-white"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="PAUSED">Paused</option>
            <option value="DRAFT">Draft</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center space-y-3">
          <Repeat className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm font-semibold text-slate-700">No billing plans found</p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Create a recurring monthly fee, split a contract into 2–3 tranches, or bill by project milestones.
          </p>
          {can('billing:manage') && (
            <button
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Create Billing Plan
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((plan) => {
            const client = clients.find((c) => c.id === plan.clientId);
            const lead = leads.find((l) => l.id === plan.leadId);
            const planInvoices = invoices.filter((inv) => inv.planId === plan.id && inv.status !== 'VOID');
            const planMilestones = milestones.filter((ms) => ms.planId === plan.id);
            const paid = planInvoices.reduce((sum, inv) => sum + inv.amountPaid, 0);
            const balance = planInvoices.reduce((sum, inv) => sum + invoiceBalance(inv), 0);
            const approved = planMilestones.filter((ms) => ms.status === 'APPROVED').length;

            return (
              <button
                key={plan.id}
                onClick={() => router.push(`/billing/plans/${plan.id}`)}
                className="text-left bg-white rounded-2xl border border-slate-200 hover:border-indigo-300 hover:shadow-sm shadow-2xs p-5 transition-all cursor-pointer group"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-slate-900 truncate group-hover:text-indigo-700">{plan.name}</h3>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${BILLING_STATUS_STYLES[plan.status]}`}>
                        {plan.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {client?.companyName || 'Unknown client'} · {client?.name}
                      {lead ? ` · ${lead.leadNumber}` : ''}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {brands.find((b) => b.id === (plan.brandId || client?.brandId))?.name || 'No brand'}
                      {client?.developerId ? ` · Dev: ${developers.find((d) => d.id === client.developerId)?.name || '—'}` : ''}
                    </p>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-full shrink-0">
                    {plan.type === 'RECURRING'
                      ? 'Recurring'
                      : plan.type === 'INSTALLMENTS'
                        ? 'Tranches'
                        : 'Milestones'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3 mt-4 text-xs">
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                      {plan.type === 'RECURRING' ? 'Per Cycle' : 'Contract Value'}
                    </div>
                    <div className="font-mono tabular-nums font-bold text-slate-900 mt-0.5">
                      {formatMoney(plan.totalValue, plan.currency)}
                      {plan.type === 'RECURRING' && (
                        <span className="text-[10px] font-normal text-slate-500"> /{intervalLabel(plan.interval)}</span>
                      )}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Collected</div>
                    <div className="font-mono tabular-nums font-bold text-emerald-700 mt-0.5">{formatMoney(paid, plan.currency)}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Outstanding</div>
                    <div className="font-mono tabular-nums font-bold text-slate-900 mt-0.5">{formatMoney(balance, plan.currency)}</div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 mt-4 text-[11px] text-slate-500">
                  <span className="flex items-center gap-1.5">
                    <CalendarClock className="w-3.5 h-3.5 text-slate-400" />
                    {plan.type === 'RECURRING' && plan.nextInvoiceAt
                      ? `Next invoice ${formatDate(plan.nextInvoiceAt)}`
                      : plan.type === 'MILESTONE'
                        ? `${approved}/${planMilestones.length} milestones approved`
                        : `${planInvoices.length} invoice(s) scheduled`}
                  </span>
                  <span className="text-indigo-600 font-semibold inline-flex items-center gap-1">
                    View plan <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <CreatePlanModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreated={(planId) => router.push(`/billing/plans/${planId}`)}
      />
    </div>
  );
};
