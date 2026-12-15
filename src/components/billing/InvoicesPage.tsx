'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCRM } from '@/context/CRMContext';
import { CreateInvoiceModal } from './CreateInvoiceModal';
import { Plus, Search, Receipt, AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import {
  INVOICE_STATUS_STYLES,
  formatDate,
  formatMoney,
  invoiceBalance,
  isInvoiceOverdue,
} from './billingUtils';

export const InvoicesPage: React.FC = () => {
  const router = useRouter();
  const { invoices, clients, payments, brands, developers, can } = useCRM();
  const brandName = (id?: string) => brands.find((b) => b.id === id)?.name || '';
  const [modalOpen, setModalOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [clientFilter, setClientFilter] = useState('ALL');
  const [brandFilter, setBrandFilter] = useState('ALL');
  const [developerFilter, setDeveloperFilter] = useState('ALL');

  const clientName = (id: string) => clients.find((c) => c.id === id)?.companyName || 'Unknown client';

  const stats = useMemo(() => {
    const open = invoices.filter(
      (inv) => ['SENT', 'PARTIALLY_PAID', 'OVERDUE'].includes(inv.status) && invoiceBalance(inv) > 0.005
    );
    const overdue = open.filter(isInvoiceOverdue);
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    return {
      outstanding: open.reduce((sum, inv) => sum + invoiceBalance(inv), 0),
      overdue: overdue.reduce((sum, inv) => sum + invoiceBalance(inv), 0),
      overdueCount: overdue.length,
      paidThisMonth: payments
        .filter((p) => new Date(p.paidAt) >= monthStart)
        .reduce((sum, p) => sum + p.amount, 0),
      drafts: invoices.filter((inv) => inv.status === 'DRAFT').length,
      scheduled: invoices.filter((inv) => inv.status === 'SCHEDULED').length,
    };
  }, [invoices, payments]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices
      .filter((inv) => {
        if (statusFilter === 'OVERDUE') {
          if (!isInvoiceOverdue(inv)) return false;
        } else if (statusFilter !== 'ALL' && inv.status !== statusFilter) {
          return false;
        }
        if (clientFilter !== 'ALL' && inv.clientId !== clientFilter) return false;
        const client = clients.find((c) => c.id === inv.clientId);
        if (brandFilter !== 'ALL' && (inv.brandId || client?.brandId) !== brandFilter) return false;
        if (developerFilter !== 'ALL' && client?.developerId !== developerFilter) return false;
        if (!q) return true;
        return (
          inv.invoiceNumber.toLowerCase().includes(q) ||
          inv.title.toLowerCase().includes(q) ||
          clientName(inv.clientId).toLowerCase().includes(q)
        );
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [invoices, statusFilter, clientFilter, brandFilter, developerFilter, search, clients]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div>
          <h2 className="text-xl font-black text-slate-900 tracking-tight">Invoices</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Generate, send and track invoices with payments, reminders and ageing
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => router.push('/billing')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
          >
            Billing Overview
          </button>
          {can('invoices:manage') && (
            <button
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg shadow-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Invoice</span>
            </button>
          )}
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Outstanding</span>
            <Clock className="w-4 h-4 text-indigo-500" />
          </div>
          <p className="text-xl font-black text-slate-900 mt-1.5 tabular-nums">{formatMoney(stats.outstanding)}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Overdue</span>
            <AlertCircle className="w-4 h-4 text-rose-500" />
          </div>
          <p className="text-xl font-black text-rose-600 mt-1.5 tabular-nums">{formatMoney(stats.overdue)}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">{stats.overdueCount} invoice(s)</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Collected This Month</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-xl font-black text-emerald-700 mt-1.5 tabular-nums">{formatMoney(stats.paidThisMonth)}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Drafts / Scheduled</span>
            <Receipt className="w-4 h-4 text-slate-500" />
          </div>
          <p className="text-xl font-black text-slate-900 mt-1.5 tabular-nums">
            {stats.drafts} <span className="text-slate-300">/</span> {stats.scheduled}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-3 flex flex-col md:flex-row md:items-center gap-3 justify-between">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search invoice #, title or client…"
              className="w-full text-xs rounded-lg border border-slate-200 pl-8 pr-3 py-1.5 text-slate-800"
            />
          </div>
          <select
            value={clientFilter}
            onChange={(e) => setClientFilter(e.target.value)}
            className="text-xs rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-700 bg-white"
          >
            <option value="ALL">All Clients</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.companyName}
              </option>
            ))}
          </select>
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
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="text-xs rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-700 bg-white"
        >
          <option value="ALL">All Statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="SCHEDULED">Scheduled</option>
          <option value="SENT">Sent</option>
          <option value="PARTIALLY_PAID">Partially Paid</option>
          <option value="OVERDUE">Overdue</option>
          <option value="PAID">Paid</option>
          <option value="VOID">Void</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/70 text-slate-500 font-medium border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4">Invoice</th>
                <th className="py-2.5 px-4">Client</th>
                <th className="py-2.5 px-4">Issue Date</th>
                <th className="py-2.5 px-4">Due Date</th>
                <th className="py-2.5 px-4 text-right">Total</th>
                <th className="py-2.5 px-4 text-right">Balance</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    No invoices found for the selected filters.
                  </td>
                </tr>
              ) : (
                filtered.map((inv) => {
                  const overdue = isInvoiceOverdue(inv);
                  return (
                    <tr
                      key={inv.id}
                      onClick={() => router.push(`/billing/invoices/${inv.id}`)}
                      className="hover:bg-slate-50/70 cursor-pointer"
                    >
                      <td className="py-3 px-4">
                        <div className="font-mono font-semibold text-slate-700">{inv.invoiceNumber}</div>
                        <div className="text-[11px] text-slate-400 truncate max-w-[260px]">{inv.title}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        <div>{clientName(inv.clientId)}</div>
                        {(inv.brandId || clients.find((c) => c.id === inv.clientId)?.brandId) && (
                          <div className="text-[10px] text-slate-400">{brandName(inv.brandId || clients.find((c) => c.id === inv.clientId)?.brandId)}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-500 whitespace-nowrap">{formatDate(inv.issueDate)}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={overdue ? 'text-rose-600 font-semibold' : 'text-slate-500'}>
                          {formatDate(inv.dueDate)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                        {formatMoney(inv.total, inv.currency)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900">
                        {formatMoney(invoiceBalance(inv), inv.currency)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                            INVOICE_STATUS_STYLES[overdue ? 'OVERDUE' : inv.status]
                          }`}
                        >
                          {overdue ? 'OVERDUE' : inv.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            router.push(`/billing/invoices/${inv.id}`);
                          }}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-700 hover:bg-slate-100 border border-slate-200 cursor-pointer"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <CreateInvoiceModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreated={(invoiceId) => router.push(`/billing/invoices/${invoiceId}`)}
      />
    </div>
  );
};
