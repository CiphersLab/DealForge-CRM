'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCRM } from '@/context/CRMContext';
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  CircleDollarSign,
  Pause,
  Play,
  Receipt,
  RotateCcw,
  Send,
  XCircle,
  FileCheck2,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import {
  BILLING_STATUS_STYLES,
  INVOICE_STATUS_STYLES,
  MILESTONE_STATUS_STYLES,
  formatDate,
  formatMoney,
  intervalLabel,
  invoiceBalance,
  isInvoiceOverdue,
} from './billingUtils';
import type { Milestone } from '@/types/crm';

export const BillingPlanDetail: React.FC<{ planId: string }> = ({ planId }) => {
  const router = useRouter();
  const {
    billingPlans,
    milestones,
    invoices,
    clients,
    leads,
    users,
    brands,
    developers,
    can,
    updateBillingPlanStatus,
    updateMilestoneStatus,
    sendInvoice,
  } = useCRM();

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const plan = billingPlans.find((p) => p.id === planId);
  const planMilestones = useMemo(
    () => milestones.filter((m) => m.planId === planId).sort((a, b) => a.order - b.order),
    [milestones, planId]
  );
  const planInvoices = useMemo(
    () =>
      invoices
        .filter((i) => i.planId === planId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [invoices, planId]
  );

  if (!plan) {
    return (
      <div className="p-8 text-center text-slate-500 bg-white rounded-xl border border-slate-200">
        <p className="text-sm font-semibold">Billing plan not found or you do not have access to it.</p>
        <button
          onClick={() => router.push('/billing/plans')}
          className="mt-4 px-4 py-2 text-xs font-bold text-indigo-600 hover:underline cursor-pointer"
        >
          Back to Plans
        </button>
      </div>
    );
  }

  const client = clients.find((c) => c.id === plan.clientId);
  const lead = leads.find((l) => l.id === plan.leadId);
  const owner = users.find((u) => u.id === plan.ownerId);
  const planBrand = brands.find((b) => b.id === (plan.brandId || client?.brandId));
  const planDeveloper = developers.find((d) => d.id === client?.developerId);
  const canManage = can('billing:manage');
  const canSend = can('invoices:send');

  const paid = planInvoices.reduce((sum, inv) => sum + inv.amountPaid, 0);
  const balance = planInvoices.reduce((sum, inv) => sum + invoiceBalance(inv), 0);
  const approvedCount = planMilestones.filter((m) => m.status === 'APPROVED').length;
  const milestoneTotal = planMilestones.reduce((sum, m) => sum + m.amount, 0);
  const milestoneInvoiced = planMilestones
    .filter((m) => planInvoices.some((inv) => inv.milestoneId === m.id && inv.status !== 'VOID'))
    .reduce((sum, m) => sum + m.amount, 0);

  const runPlanAction = async (action: string) => {
    if (action === 'cancel' && !window.confirm('Cancel this billing plan? Future scheduled invoices will be voided.')) return;
    if (action === 'complete' && !window.confirm('Mark this billing plan as completed? Remaining scheduled invoices will be voided.')) return;
    setBusyAction(`plan-${action}`);
    setNotice(null);
    await updateBillingPlanStatus(plan.id, action);
    setBusyAction(null);
    setNotice({ type: 'success', text: `Plan updated (${action}).` });
  };

  const runMilestoneAction = async (milestone: Milestone, action: string) => {
    setBusyAction(`ms-${milestone.id}-${action}`);
    setNotice(null);
    await updateMilestoneStatus(milestone.id, action);
    setBusyAction(null);
    if (action === 'approve') {
      setNotice({ type: 'success', text: `Milestone "${milestone.title}" approved. Invoice generated and scheduled.` });
    } else if (action === 'invoice') {
      setNotice({ type: 'success', text: `Invoice generated for milestone "${milestone.title}".` });
    }
  };

  const handleSendInvoice = async (invoiceId: string, scheduled: boolean) => {
    setBusyAction(`inv-${invoiceId}`);
    setNotice(null);
    const result = await sendInvoice(invoiceId, { manual: !scheduled });
    setBusyAction(null);
    if (result) {
      const status = result.email?.status;
      setNotice({
        type: status === 'FAILED' ? 'error' : 'success',
        text:
          status === 'SENT'
            ? 'Invoice issued and emailed to the client.'
            : status === 'SKIPPED'
              ? 'Invoice issued. Email skipped (configure RESEND_API_KEY or check client billing email).'
              : `Invoice issued, but email failed${result.email?.error ? `: ${result.email.error}` : '.'}`,
      });
    }
  };

  const typeLabel =
    plan.type === 'RECURRING' ? 'Recurring Subscription' : plan.type === 'INSTALLMENTS' ? 'Installment Plan' : 'Milestone Plan';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-3 border-b border-slate-200/80">
        <div className="flex items-start gap-3">
          <button
            onClick={() => router.push('/billing/plans')}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-500 hover:text-slate-900 cursor-pointer"
            title="Back to plans"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-black text-slate-900 tracking-tight">{plan.name}</h2>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${BILLING_STATUS_STYLES[plan.status]}`}>
                {plan.status}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-full">
                {typeLabel}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {client?.companyName} · {client?.name}
              {lead ? ` · Lead ${lead.leadNumber}` : ''} · Owner: {owner?.name || '—'}
            </p>
          </div>
        </div>
        {canManage && (
          <div className="flex flex-wrap items-center gap-2">
            {plan.status === 'DRAFT' && (
              <button
                onClick={() => runPlanAction('activate')}
                disabled={busyAction !== null}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg disabled:opacity-60 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" /> Activate Plan
              </button>
            )}
            {plan.status === 'ACTIVE' && (
              <button
                onClick={() => runPlanAction('pause')}
                disabled={busyAction !== null}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded-lg disabled:opacity-60 cursor-pointer"
              >
                <Pause className="w-3.5 h-3.5" /> Pause
              </button>
            )}
            {plan.status === 'PAUSED' && (
              <button
                onClick={() => runPlanAction('resume')}
                disabled={busyAction !== null}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg disabled:opacity-60 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" /> Resume
              </button>
            )}
            {['ACTIVE', 'PAUSED'].includes(plan.status) && (
              <button
                onClick={() => runPlanAction('complete')}
                disabled={busyAction !== null}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 rounded-lg disabled:opacity-60 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Complete
              </button>
            )}
            {['ACTIVE', 'PAUSED', 'DRAFT'].includes(plan.status) && (
              <button
                onClick={() => runPlanAction('cancel')}
                disabled={busyAction !== null}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-lg disabled:opacity-60 cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" /> Cancel
              </button>
            )}
          </div>
        )}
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

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {plan.type === 'RECURRING' ? 'Amount per Cycle' : 'Contract Value'}
          </div>
          <div className="text-xl font-black text-slate-900 mt-1 tabular-nums">
            {formatMoney(plan.totalValue, plan.currency)}
            {plan.type === 'RECURRING' && <span className="text-xs font-medium text-slate-500"> /{intervalLabel(plan.interval)}</span>}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {plan.type === 'MILESTONE' ? `${milestoneInvoiced > 0 ? formatMoney(milestoneInvoiced, plan.currency) + ' invoiced' : 'No milestones invoiced yet'}` : `Invoices generated: ${planInvoices.filter((i) => i.status !== 'VOID').length}`}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Collected</div>
          <div className="text-xl font-black text-emerald-700 mt-1 tabular-nums">{formatMoney(paid, plan.currency)}</div>
          <div className="text-[11px] text-slate-500 mt-1">{planInvoices.filter((i) => i.status === 'PAID').length} paid invoice(s)</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Outstanding</div>
          <div className="text-xl font-black text-slate-900 mt-1 tabular-nums">{formatMoney(balance, plan.currency)}</div>
          <div className="text-[11px] text-slate-500 mt-1">
            {planInvoices.filter((i) => isInvoiceOverdue(i)).length} overdue
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {plan.type === 'MILESTONE' ? 'Milestones Approved' : 'Next Invoice'}
          </div>
          {plan.type === 'MILESTONE' ? (
            <>
              <div className="text-xl font-black text-slate-900 mt-1 tabular-nums">
                {approvedCount}/{planMilestones.length}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">of {formatMoney(milestoneTotal, plan.currency)}</div>
            </>
          ) : (
            <>
              <div className="text-xl font-black text-slate-900 mt-1 flex items-center gap-1.5">
                <CalendarClock className="w-4 h-4 text-indigo-500" />
                {plan.nextInvoiceAt ? formatDate(plan.nextInvoiceAt) : '—'}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Started {formatDate(plan.startDate)}
                {plan.endDate ? ` · Ends ${formatDate(plan.endDate)}` : ''}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Milestones */}
          {plan.type === 'MILESTONE' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Milestones</h3>
                  <p className="text-[11px] text-slate-500">
                    Complete a milestone, approve it, and its invoice is generated automatically
                  </p>
                </div>
                <span className="text-xs font-mono font-bold text-slate-700">
                  {formatMoney(milestoneTotal, plan.currency)}
                </span>
              </div>
              <div className="divide-y divide-slate-100">
                {planMilestones.length === 0 && (
                  <p className="p-8 text-center text-xs text-slate-400">No milestones in this plan.</p>
                )}
                {planMilestones.map((ms) => {
                  const linkedInvoice = planInvoices.find((inv) => inv.milestoneId === ms.id && inv.status !== 'VOID');
                  const isLate =
                    ['PENDING', 'IN_PROGRESS'].includes(ms.status) &&
                    new Date(ms.dueDate) < new Date(new Date().toISOString().slice(0, 10));
                  const busy = busyAction?.startsWith(`ms-${ms.id}`);
                  return (
                    <div key={ms.id} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[11px] font-mono text-slate-400">#{ms.order}</span>
                            <h4 className="text-xs font-bold text-slate-900">{ms.title}</h4>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${MILESTONE_STATUS_STYLES[ms.status]}`}>
                              {ms.status.replace('_', ' ')}
                            </span>
                            {isLate && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                                OVERDUE
                              </span>
                            )}
                          </div>
                          {ms.description && <p className="text-[11px] text-slate-500 mt-1">{ms.description}</p>}
                          <p className="text-[11px] text-slate-500 mt-1">
                            Due {formatDate(ms.dueDate)}
                            {ms.completedAt ? ` · Completed ${formatDate(ms.completedAt)}` : ''}
                            {ms.approvedAt ? ` · Approved ${formatDate(ms.approvedAt)}` : ''}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono tabular-nums font-bold text-sm text-slate-900">
                            {formatMoney(ms.amount, plan.currency)}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {canManage && ms.status === 'PENDING' && (
                          <button
                            onClick={() => runMilestoneAction(ms, 'start')}
                            disabled={busy || busyAction !== null}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-sky-700 bg-sky-50 border border-sky-200 hover:bg-sky-100 disabled:opacity-50 cursor-pointer"
                          >
                            <Play className="w-3 h-3" /> Start
                          </button>
                        )}
                        {canManage && ['PENDING', 'IN_PROGRESS'].includes(ms.status) && (
                          <button
                            onClick={() => runMilestoneAction(ms, 'complete')}
                            disabled={busy || busyAction !== null}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 disabled:opacity-50 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3 h-3" /> Mark Complete
                          </button>
                        )}
                        {canManage && ms.status === 'COMPLETED' && (
                          <>
                            <button
                              onClick={() => runMilestoneAction(ms, 'approve')}
                              disabled={busy || busyAction !== null}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                            >
                              <FileCheck2 className="w-3 h-3" /> Approve &amp; Generate Invoice
                            </button>
                            <button
                              onClick={() => runMilestoneAction(ms, 'reopen')}
                              disabled={busy || busyAction !== null}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" /> Reopen
                            </button>
                          </>
                        )}
                        {canManage && ms.status === 'APPROVED' && !linkedInvoice && (
                          <button
                            onClick={() => runMilestoneAction(ms, 'invoice')}
                            disabled={busy || busyAction !== null}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                          >
                            <Receipt className="w-3 h-3" /> Generate Invoice
                          </button>
                        )}
                        {linkedInvoice && (
                          <button
                            onClick={() => router.push(`/billing/invoices/${linkedInvoice.id}`)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 cursor-pointer"
                          >
                            <Receipt className="w-3 h-3" /> {linkedInvoice.invoiceNumber} · {linkedInvoice.status.replace('_', ' ')}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Invoices list */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Invoices</h3>
                <p className="text-[11px] text-slate-500">
                  {plan.type === 'RECURRING'
                    ? 'Cycles are generated automatically on each billing date'
                    : plan.type === 'INSTALLMENTS'
                      ? 'Tranche invoices are scheduled automatically'
                      : 'Invoices generated from approved milestones'}
                </p>
              </div>
              <button
                onClick={() => router.push('/billing/invoices')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
              >
                All invoices
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/70 text-slate-500 border-b border-slate-100">
                  <tr>
                    <th className="py-2.5 px-4 font-medium">Invoice</th>
                    <th className="py-2.5 px-4 font-medium">Due</th>
                    <th className="py-2.5 px-4 font-medium text-right">Total</th>
                    <th className="py-2.5 px-4 font-medium text-right">Balance</th>
                    <th className="py-2.5 px-4 font-medium">Status</th>
                    <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {planInvoices.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        No invoices yet.
                      </td>
                    </tr>
                  )}
                  {planInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4 cursor-pointer" onClick={() => router.push(`/billing/invoices/${inv.id}`)}>
                        <div className="font-mono font-semibold text-slate-700">{inv.invoiceNumber}</div>
                        <div className="text-[11px] text-slate-400 truncate max-w-[240px]">{inv.title}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-500 whitespace-nowrap">{formatDate(inv.dueDate)}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                        {formatMoney(inv.total, inv.currency)}
                      </td>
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
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {canSend && ['DRAFT', 'SCHEDULED'].includes(inv.status) && (
                          <button
                            onClick={() => handleSendInvoice(inv.id, inv.status === 'SCHEDULED')}
                            disabled={busyAction !== null}
                            className="inline-flex items-center gap-1 px-2 py-1 mr-1 rounded-lg text-[11px] font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                          >
                            <Send className="w-3 h-3" /> {inv.status === 'SCHEDULED' ? 'Send Now' : 'Issue & Send'}
                          </button>
                        )}
                        <button
                          onClick={() => router.push(`/billing/invoices/${inv.id}`)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Side info */}
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <CircleDollarSign className="w-4 h-4 text-indigo-600" /> Plan Details
            </h3>
            <div className="flex justify-between"><span className="text-slate-500">Client</span><span className="font-semibold text-slate-800">{client?.companyName || '—'}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Contact</span><span className="font-semibold text-slate-800">{client?.name || '—'}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Billing email</span><span className="font-medium text-slate-700 truncate max-w-[160px]">{client?.billingEmail || client?.email || '—'}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Start date</span><span className="font-medium text-slate-700">{formatDate(plan.startDate)}</span></div>
            {plan.endDate && (
              <div className="flex justify-between"><span className="text-slate-500">End date</span><span className="font-medium text-slate-700">{formatDate(plan.endDate)}</span></div>
            )}
            <div className="flex justify-between"><span className="text-slate-500">Brand</span><span className="font-medium text-slate-700">{planBrand?.name || '—'}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Developer</span><span className="font-medium text-slate-700">{planDeveloper?.name || 'Unassigned'}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Currency</span><span className="font-medium text-slate-700">{plan.currency}</span></div>
            {plan.type === 'RECURRING' && (
              <>
                <div className="flex justify-between"><span className="text-slate-500">Interval</span><span className="font-medium text-slate-700">{plan.interval.toLowerCase()}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Auto-renew</span><span className="font-medium text-slate-700">{plan.autoRenew ? 'Yes' : 'No'}</span></div>
              </>
            )}
            <div className="flex justify-between"><span className="text-slate-500">Reminder days</span><span className="font-medium text-slate-700">{plan.reminderDaysBefore.join(', ') || '—'} before due</span></div>
          </div>

          {lead && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 space-y-2 text-xs">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-indigo-600" /> Linked Lead
              </h3>
              <p className="font-mono text-slate-500">{lead.leadNumber}</p>
              <p className="font-semibold text-slate-800">{lead.title}</p>
              <button
                onClick={() => router.push(`/leads/${lead.id}`)}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
              >
                Open lead workspace →
              </button>
            </div>
          )}

          {plan.notes && (
            <div className="bg-slate-50 rounded-2xl border border-slate-200 p-5 text-xs">
              <h3 className="text-sm font-bold text-slate-900 mb-2">Internal Notes</h3>
              <p className="text-slate-600 whitespace-pre-line leading-relaxed">{plan.notes}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
