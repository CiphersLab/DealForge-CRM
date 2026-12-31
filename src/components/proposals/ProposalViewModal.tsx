'use client';

import React from 'react';
import { Proposal, Client, Lead, Package } from '../../types/crm';
import { Modal } from '../common/Modal';
import { pdfService } from '../../services/pdfService';
import { Download, Printer, CheckCircle2, ShieldCheck, Clock, FileText, Trash2 } from 'lucide-react';
import { useCRM } from '../../context/CRMContext';

export const ProposalViewModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  proposal: Proposal | null;
}> = ({ isOpen, onClose, proposal }) => {
  const { clients, leads, packages, updateProposalStatus, deleteProposal, can } = useCRM();

  if (!isOpen || !proposal) return null;

  const lead = leads.find((l) => l.id === proposal.leadId);
  const client = clients.find((c) => c.id === proposal.clientId);
  const pkg = packages.find((p) => p.id === proposal.packageId);

  const handleDownload = () => {
    if (client && lead) {
      pdfService.downloadProposalPDF(proposal, client, lead, pkg);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete proposal ${proposal.proposalNumber}? This cannot be undone.`)) return;
    await deleteProposal(proposal.id);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Proposal Document: ${proposal.proposalNumber}`}
      subtitle={`Prepared for ${client?.companyName} • Status: ${proposal.status}`}
      maxWidth="4xl"
    >
      <div className="space-y-6">
        {/* Controls Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Update Status:</span>
            <select
              value={proposal.status}
              disabled={!can('proposals:update_status')}
              onChange={(e) => updateProposalStatus(proposal.id, e.target.value as any)}
              className="text-xs font-bold rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-slate-800 disabled:opacity-60"
            >
              <option value="DRAFT">DRAFT</option>
              <option value="GENERATED">GENERATED</option>
              <option value="SENT">SENT</option>
              <option value="VIEWED">VIEWED</option>
              <option value="ACCEPTED">ACCEPTED (Won)</option>
              <option value="REJECTED">REJECTED</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Preview</span>
            </button>
            <button
              onClick={handleDownload}
              className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white shadow-2xs flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Signed PDF</span>
            </button>
            {can('proposals:delete') && (
              <button
                onClick={handleDelete}
                className="px-3 py-1.5 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-xs font-semibold text-rose-600 flex items-center gap-1.5 cursor-pointer"
                title="Delete proposal"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            )}
          </div>
        </div>

        {/* Formatted Proposal Printable Document Sheet */}
        <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-xs space-y-6 text-slate-900 font-sans">
          {/* Header Bar */}
          <div className="flex items-start justify-between border-b border-slate-200 pb-6">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="w-6 h-6 rounded-lg bg-indigo-600 flex items-center justify-center text-white text-xs font-bold">
                  N
                </span>
                <span className="font-extrabold text-base tracking-tight text-slate-900">
                  DEALFORGE DIGITAL SOLUTIONS
                </span>
              </div>
              <p className="text-xs text-slate-500">Enterprise Digital Transformation & Software Systems</p>
              <p className="text-xs text-slate-500">London • New York • Singapore • Dubai</p>
            </div>

            <div className="text-right">
              <span className="text-xs font-mono font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded">
                {proposal.proposalNumber}
              </span>
              <p className="text-xs text-slate-500 mt-1">Date: {new Date(proposal.createdAt).toLocaleDateString()}</p>
              <p className="text-xs text-slate-500">Valid Until: {proposal.validUntil}</p>
            </div>
          </div>

          {/* Client Recipient */}
          <div className="p-4 bg-slate-50/70 rounded-xl border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                Client Organization
              </span>
              <h4 className="font-extrabold text-sm text-slate-900">{client?.companyName}</h4>
              <p className="text-slate-600">Attn: {client?.name}</p>
              <p className="text-slate-500">{client?.city}, {client?.email}</p>
            </div>

            <div className="sm:text-right">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                Package Tier
              </span>
              <p className="font-bold text-slate-900">{proposal.packageName || 'Growth Accelerator'}</p>
              <p className="text-emerald-700 font-extrabold text-base">
                ${proposal.total.toLocaleString()} {proposal.currency}
              </p>
            </div>
          </div>

          {/* Project Title & Overview */}
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-slate-900">Project Overview</h3>
            <p className="text-xs text-slate-700 leading-relaxed">{proposal.projectOverview}</p>
          </div>

          {/* Requirements & Scope */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-2">
              <h4 className="font-bold text-slate-900">1. Key Business Requirements</h4>
              <ul className="space-y-1 text-slate-600 text-[11px]">
                {proposal.requirements.map((r, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="text-indigo-600 font-bold">•</span>
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-2">
              <h4 className="font-bold text-slate-900">2. Scope of Work</h4>
              <ul className="space-y-1 text-slate-600 text-[11px]">
                {proposal.scope.map((s, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="text-emerald-600 font-bold">✓</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Commercial Breakdown Table */}
          <div className="border border-slate-200 rounded-xl overflow-hidden text-xs">
            <div className="bg-slate-50 px-4 py-2.5 font-bold text-slate-700 border-b border-slate-200 flex justify-between">
              <span>Investment Component</span>
              <span>Amount</span>
            </div>
            <div className="p-4 space-y-2">
              <div className="flex justify-between text-slate-700">
                <span>Base Platform Implementation ({proposal.packageName || 'Package'})</span>
                <span>${proposal.subtotal.toLocaleString()} {proposal.currency}</span>
              </div>
              {proposal.discount > 0 && (
                <div className="flex justify-between text-emerald-600 font-semibold">
                  <span>Client Discount Incentive</span>
                  <span>-${proposal.discount.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-500">
                <span>Estimated Taxes / VAT (10%)</span>
                <span>${proposal.tax.toLocaleString()}</span>
              </div>
              <div className="pt-2 border-t border-slate-200 flex justify-between font-extrabold text-sm text-slate-900">
                <span>TOTAL INVESTMENT</span>
                <span>${proposal.total.toLocaleString()} {proposal.currency}</span>
              </div>
            </div>
          </div>

          {/* Terms */}
          <div className="text-[11px] text-slate-500 space-y-1 pt-2">
            <p className="font-bold text-slate-700">Payment Milestones & Warranty:</p>
            <p>{proposal.terms}</p>
          </div>
        </div>
      </div>
    </Modal>
  );
};
