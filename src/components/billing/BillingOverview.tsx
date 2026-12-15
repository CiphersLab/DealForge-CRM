'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCRM } from '@/context/CRMContext';
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Play,
  Receipt,
  Repeat,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  BILLING_STATUS_STYLES,
  INVOICE_STATUS_STYLES,
  formatDate,
  formatMoney,
  intervalLabel,
  invoiceBalance,
  isInvoiceOverdue,
  monthlyEquivalent,
} from './billingUtils';

export const BillingOverview: React.FC = () => {
  const router = useRouter();
  const { invoices, payments, billingPlans, milestones, clients, brands, developers, can, runBillingSweep } = useCRM();
  const [sweepBusy, setSweepBusy] = useState(false);
  const [sweepMessage, setSweepMessage] = useState<string | null>(null);
  const [brandFilter, setBrandFilter] = useState('ALL');
  const [developerFilter, setDeveloperFilter] = useState('ALL');

  const stats = useMemo(() => {
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

    const matchesFilters = (clientId: string, explicitBrandId?: string | null) => {
      const client = clients.find((c) => c.id === clientId);
      const effectiveBrand = explicitBrandId || client?.brandId;
      if (brandFilter !== 'ALL' && effectiveBrand !== brandFilter) return false;
      if (developerFilter !== 'ALL' && client?.developerId !== developerFilter) return false;
      return true;
    };
    const scopedInvoices = invoices.filter((inv) => matchesFilters(inv.clientId, inv.brandId));
    const scopedPlans = billingPlans.filter((p) => matchesFilters(p.clientId, p.brandId));
    const scopedInvoiceIds = new Set(scopedInvoices.map((i) => i.id));
    const scopedPayments = payments.filter((p) => scopedInvoiceIds.has(p.invoiceId));
    const scopedMilestones = milestones.filter((m) => scopedPlans.some((p) => p.id === m.planId));

    const liveInvoices = scopedInvoices.filter((inv) => !['VOID', 'DRAFT'].includes(inv.status));
    const outstandingInvoices = scopedInvoices.filter(
      (inv) => ['SENT', 'PARTIALLY_PAID', 'OVERDUE'].includes(inv.status) && invoiceBalance(inv) > 0.005
    );
    const overdueInvoices = outstandingInvoices.filter(isInvoiceOverdue);
    const outstanding = outstandingInvoices.reduce((sum, inv) => sum + invoiceBalance(inv), 0);
    const overdueAmount = overdueInvoices.reduce((sum, inv) => sum + invoiceBalance(inv), 0);
    const collectedThisMonth = scopedPayments
      .filter((p) => new Date(p.paidAt) >= monthStart)
      .reduce((sum, p) => sum + p.amount, 0);

    const activePlans = scopedPlans.filter((p) => p.status === 'ACTIVE');
    const mrr = activePlans
      .filter((p) => p.type === 'RECURRING')
      .reduce((sum, p) => sum + monthlyEquivalent(p.totalValue, p.interval), 0);

    const buckets = { current: 0, d1_30: 0, d31_60: 0, d60plus: 0 };
    for (const inv of outstandingInvoices) {
      const balance = invoiceBalance(inv);
      const due = new Date(inv.dueDate);
      if (due >= todayStart) {
        buckets.current += balance;
        continue;
      }
      const daysLate = Math.floor((todayStart.getTime() - due.getTime()) / 86400000);
      if (daysLate <= 30) buckets.d1_30 += balance;
      else if (daysLate <= 60) buckets.d31_60 += balance;
      else buckets.d60plus += balance;
    }

    const upcoming = scopedInvoices
      .filter(
        (inv) =>
          inv.status === 'SCHEDULED' ||
          (['SENT', 'PARTIALLY_PAID'].includes(inv.status) && new Date(inv.dueDate) >= todayStart && invoiceBalance(inv) > 0.005)
      )
      .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
      .slice(0, 5);

    const recent = [...scopedInvoices]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 6);

    return {
      liveCount: liveInvoices.length,
      outstandingInvoices,
      overdueInvoices,
      outstanding,
      overdueAmount,
      collectedThisMonth,
      activePlans,
      mrr,
      buckets,
      upcoming,
      recent,
      paymentsCount: scopedPayments.length,
      milestonesCount: scopedMilestones.length,
    };
  }, [invoices, payments, billingPlans, milestones, clients, brandFilter, developerFilter]);

  const handleSweep = async () => {
    setSweepBusy(true);
    setSweepMessage(null);
    const summary = await runBillingSweep();
    setSweepBusy(false);
    if (summary) {
      setSweepMessage(
        `Sweep finished — recurring invoices: ${summary.recurringInvoices}, issued: ${summary.issued}, overdue: ${summary.overdue}, emails: ${summary.reminders}, follow-ups due/overdue: ${summary.followUpsDue}/${summary.followUpsOverdue}, milestones overdue: ${summary.milestonesOverdue}.`
      );
    }
  };

  const clientName = (id: string) => clients.find((c) => c.id === id)?.companyName || 'Unknown client';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div>
          <h2 className="text-xl font-black text-slate-900 tracking-tight">Billing Overview</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Subscriptions, installment plans, milestones, invoices and collections at a glance
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {can('billing:manage') && (
            <button
              onClick={handleSweep}
              disabled={sweepBusy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg disabled:opacity-60 cursor-pointer"
              title="Generate due invoices, mark overdue items and send reminders now"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{sweepBusy ? 'Running sweep…' : 'Run Billing Sweep'}</span>
            </button>
          )}
          {can('billing:view') && (
            <button
              onClick={() => router.push('/billing/plans')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
            >
              <Repeat className="w-3.5 h-3.5" />
              <span>Plans & Subscriptions</span>
            </button>
          )}
          {can('invoices:view') && (
            <button
              onClick={() => router.push('/billing/invoices')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg shadow-xs cursor-pointer"
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>All Invoices</span>
            </button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-3 flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mr-1">Filters</span>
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
        {(brandFilter !== 'ALL' || developerFilter !== 'ALL') && (
          <button
            onClick={() => { setBrandFilter('ALL'); setDeveloperFilter('ALL'); }}
            className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
          >
            Clear filters
          </button>
        )}
      </div>

      {sweepMessage && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{sweepMessage}</span>
        </div>
      )}

      {/* KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Outstanding</span>
            <Wallet className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2 tabular-nums">{formatMoney(stats.outstanding)}</p>
          <p className="text-[11px] text-slate-500 mt-1">{stats.outstandingInvoices.length} open invoice(s)</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Overdue</span>
            <AlertCircle className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-2xl font-black text-rose-600 mt-2 tabular-nums">{formatMoney(stats.overdueAmount)}</p>
          <p className="text-[11px] text-slate-500 mt-1">{stats.overdueInvoices.length} overdue invoice(s)</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Collected This Month</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2 tabular-nums">{formatMoney(stats.collectedThisMonth)}</p>
          <p className="text-[11px] text-slate-500 mt-1">{stats.paymentsCount} payment(s) recorded</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Recurring MRR</span>
            <Repeat className="w-4 h-4 text-purple-600" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2 tabular-nums">{formatMoney(stats.mrr)}</p>
          <p className="text-[11px] text-slate-500 mt-1">
            {stats.activePlans.length} active plan(s) · {stats.milestonesCount} milestone(s)
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent invoices */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Recent Invoices</h3>
              <p className="text-[11px] text-slate-500">Latest invoices across all billing plans</p>
            </div>
            <button
              onClick={() => router.push('/billing/invoices')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
            >
              <span>View all</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/70 text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="py-2.5 px-4 font-medium">Invoice</th>
                  <th className="py-2.5 px-4 font-medium">Client</th>
                  <th className="py-2.5 px-4 font-medium">Due</th>
                  <th className="py-2.5 px-4 font-medium text-right">Balance</th>
                  <th className="py-2.5 px-4 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats.recent.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-400">
                      No invoices yet. Create a billing plan or a manual invoice to get started.
                    </td>
                  </tr>
                ) : (
                  stats.recent.map((inv) => (
                    <tr
                      key={inv.id}
                      onClick={() => router.push(`/billing/invoices/${inv.id}`)}
                      className="hover:bg-slate-50/70 cursor-pointer"
                    >
                      <td className="py-3 px-4">
                        <div className="font-mono font-semibold text-slate-700">{inv.invoiceNumber}</div>
                        <div className="text-[11px] text-slate-400 truncate max-w-[220px]">{inv.title}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-700">{clientName(inv.clientId)}</td>
                      <td className="py-3 px-4 text-slate-500 whitespace-nowrap">{formatDate(inv.dueDate)}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {formatMoney(invoiceBalance(inv), inv.currency)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                            INVOICE_STATUS_STYLES[isInvoiceOverdue(inv) ? 'OVERDUE' : inv.status]
                          }`}
                        >
                          {isInvoiceOverdue(inv) ? 'OVERDUE' : inv.status.replace('_', ' ')}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Aging + upcoming */}
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-indigo-600" />
              Receivables Aging
            </h3>
            <div className="mt-4 space-y-3 text-xs">
              {[
                ['Not yet due', stats.buckets.current, 'bg-slate-400'],
                ['1–30 days late', stats.buckets.d1_30, 'bg-amber-500'],
                ['31–60 days late', stats.buckets.d31_60, 'bg-orange-500'],
                ['60+ days late', stats.buckets.d60plus, 'bg-rose-500'],
              ].map(([label, amount, color]) => {
                const total = Math.max(1, stats.outstanding);
                const pct = Math.min(100, Math.round(((amount as number) / total) * 100));
                return (
                  <div key={label as string}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-slate-600">{label as string}</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        {formatMoney(amount as number)}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div className={`h-full rounded-full ${color as string}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-indigo-600" />
              Upcoming & Scheduled
            </h3>
            {stats.upcoming.length === 0 ? (
              <p className="text-xs text-slate-400 mt-3">No upcoming invoices.</p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {stats.upcoming.map((inv) => (
                  <button
                    key={inv.id}
                    onClick={() => router.push(`/billing/invoices/${inv.id}`)}
                    className="w-full text-left p-2.5 rounded-xl border border-slate-100 hover:bg-slate-50 cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800">{inv.invoiceNumber}</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        {formatMoney(invoiceBalance(inv), inv.currency)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1">
                      <span className="truncate max-w-[150px]">{clientName(inv.clientId)}</span>
                      <span>{formatDate(inv.dueDate)}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Active Plans</h3>
              <button
                onClick={() => router.push('/billing/plans')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
              >
                Manage
              </button>
            </div>
            {stats.activePlans.length === 0 ? (
              <p className="text-xs text-slate-400 mt-3">No active billing plans.</p>
            ) : (
              <div className="mt-3 space-y-2">
                {stats.activePlans.slice(0, 4).map((plan) => (
                  <button
                    key={plan.id}
                    onClick={() => router.push(`/billing/plans/${plan.id}`)}
                    className="w-full text-left flex items-center justify-between gap-2 p-2 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800 truncate">{plan.name}</p>
                      <p className="text-[11px] text-slate-400">
                        {clientName(plan.clientId)} · {plan.type.toLowerCase()}
                      </p>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${BILLING_STATUS_STYLES[plan.status]}`}
                    >
                      {plan.type === 'RECURRING'
                        ? `${formatMoney(plan.totalValue, plan.currency)}/${intervalLabel(plan.interval)}`
                        : formatMoney(plan.totalValue, plan.currency)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
