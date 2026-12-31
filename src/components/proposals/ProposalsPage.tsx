'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCRM } from '../../context/CRMContext';
import { Proposal } from '../../types/crm';
import { ProposalViewModal } from './ProposalViewModal';
import { ProposalBuilderModal } from './ProposalBuilderModal';
import { pdfService } from '../../services/pdfService';
import {
  FileText,
  Plus,
  Download,
  Eye,
  ArrowRight,
  Receipt,
  Trash2,
} from 'lucide-react';

export const ProposalsPage: React.FC<{
  onSelectLead: (leadId: string) => void;
}> = ({ onSelectLead }) => {
  const router = useRouter();
  const { proposals, leads, clients, packages, currentUser, can, createInvoice, deleteProposal } = useCRM();
  const [invoiceBusyId, setInvoiceBusyId] = useState<string | null>(null);
  const [builderLeadId, setBuilderLeadId] = useState<string>(leads[0]?.id || '');

  const handleCreateInvoice = async (p: Proposal) => {
    setInvoiceBusyId(p.id);
    const invoice = await createInvoice({ fromProposalId: p.id });
    setInvoiceBusyId(null);
    if (invoice) router.push(`/billing/invoices/${invoice.id}`);
  };

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedProposalForView, setSelectedProposalForView] = useState<Proposal | null>(null);
  const [builderOpen, setBuilderOpen] = useState(false);

  const handleDeleteProposal = async (p: Proposal) => {
    if (!window.confirm(`Delete proposal ${p.proposalNumber}? This cannot be undone.`)) return;
    await deleteProposal(p.id);
    if (selectedProposalForView?.id === p.id) setSelectedProposalForView(null);
  };

  const filteredProposals = proposals.filter((p) => {
    if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
    return true;
  });

  const handleDownloadPDF = (p: Proposal) => {
    const lead = leads.find((l) => l.id === p.leadId);
    const client = clients.find((c) => c.id === p.clientId);
    const pkg = packages.find((pk) => pk.id === p.packageId);

    if (lead && client) {
      pdfService.downloadProposalPDF(p, client, lead, pkg);
    }
  };

  const getStatusColor = (status: Proposal['status']) => {
    switch (status) {
      case 'ACCEPTED':
        return 'text-emerald-700 bg-emerald-50 border-emerald-200/60';
      case 'REJECTED':
        return 'text-rose-700 bg-rose-50 border-rose-200/60';
      case 'SENT':
      case 'VIEWED':
        return 'text-blue-700 bg-blue-50 border-blue-200/60';
      default:
        return 'text-slate-700 bg-slate-100 border-slate-200/60';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Proposals & Quotations</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Commercial agreements, package breakdowns, and downloadable customer-facing PDF proposals
          </p>
        </div>

        {can('proposals:create') && (
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <select
              value={builderLeadId}
              onChange={(e) => setBuilderLeadId(e.target.value)}
              className="text-xs font-medium rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-slate-700 max-w-[220px]"
              title="Lead for the new proposal"
            >
              {leads.map((l) => {
                const c = clients.find((cl) => cl.id === l.clientId);
                return (
                  <option key={l.id} value={l.id}>
                    {l.leadNumber} — {c?.companyName || l.title}
                  </option>
                );
              })}
            </select>
            <button
              onClick={() => setBuilderOpen(true)}
              disabled={!builderLeadId}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Proposal</span>
            </button>
          </div>
        )}
      </div>

      {/* Status Filter Segmented Control */}
      <div className="flex items-center p-0.5 bg-slate-100 rounded-lg text-xs font-medium self-start overflow-x-auto max-w-full">
        {['ALL', 'DRAFT', 'GENERATED', 'SENT', 'VIEWED', 'ACCEPTED', 'REJECTED'].map((st) => (
          <button
            key={st}
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              statusFilter === st
                ? 'bg-white text-slate-900 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {st === 'ALL' ? 'All' : st.charAt(0) + st.slice(1).toLowerCase()} ({st === 'ALL' ? proposals.length : proposals.filter((p) => p.status === st).length})
          </button>
        ))}
      </div>

      {/* Proposals Grid / Table */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/70 text-slate-500 font-medium border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4">Ref Number</th>
                <th className="py-2.5 px-4">Client Company</th>
                <th className="py-2.5 px-4">Proposal Title</th>
                <th className="py-2.5 px-4">Package</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Value</th>
                <th className="py-2.5 px-4">Valid Until</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProposals.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    No proposals found in this category.
                  </td>
                </tr>
              ) : (
                filteredProposals.map((p) => {
                  const client = clients.find((c) => c.id === p.clientId);
                  const lead = leads.find((l) => l.id === p.leadId);

                  return (
                    <tr key={p.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3 px-4 font-mono text-slate-600 font-medium text-[11px]">
                        {p.proposalNumber}
                      </td>

                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{client?.companyName}</p>
                        <p className="text-[11px] text-slate-400">{client?.name}</p>
                      </td>

                      <td className="py-3 px-4 text-slate-800 max-w-xs truncate">
                        {p.title}
                      </td>

                      <td className="py-3 px-4 text-slate-600">
                        <span className="text-[11px] text-slate-600">
                          {p.packageName || 'Custom Scope'}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-medium border ${getStatusColor(
                            p.status
                          )}`}
                        >
                          {p.status}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900">
                        ${p.total.toLocaleString()} {p.currency}
                      </td>

                      <td className="py-3 px-4 text-slate-500 font-mono tabular-nums">
                        {p.validUntil}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setSelectedProposalForView(p)}
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                            title="Preview proposal"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => handleDownloadPDF(p)}
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                            title="Download PDF document"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>

                          {can('invoices:manage') && (
                            <button
                              onClick={() => handleCreateInvoice(p)}
                              disabled={invoiceBusyId === p.id}
                              className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-md transition-colors cursor-pointer disabled:opacity-50"
                              title="Create draft invoice from proposal"
                            >
                              <Receipt className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {lead && (
                            <button
                              onClick={() => onSelectLead(lead.id)}
                              className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                              title="Go to lead"
                            >
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {can('proposals:delete') && (
                            <button
                              onClick={() => handleDeleteProposal(p)}
                              className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors cursor-pointer"
                              title="Delete proposal"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Builder Modal */}
      <ProposalBuilderModal
        key={`${builderLeadId}-${builderOpen}`}
        isOpen={builderOpen}
        onClose={() => setBuilderOpen(false)}
        leadId={builderLeadId}
      />

      {/* View Modal */}
      <ProposalViewModal
        isOpen={!!selectedProposalForView}
        onClose={() => setSelectedProposalForView(null)}
        proposal={selectedProposalForView}
      />
    </div>
  );
};
