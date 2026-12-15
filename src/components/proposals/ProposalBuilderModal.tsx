'use client';

import React, { useState } from 'react';
import { useCRM } from '../../context/CRMContext';
import { Modal } from '../common/Modal';
import { Proposal, Package } from '../../types/crm';
import { pdfService } from '../../services/pdfService';
import {
  FileText,
  Sparkles,
  Download,
  Plus,
  Trash2,
  Check,
  Package as PackageIcon,
  Layers,
  Calendar,
  DollarSign,
  ShieldCheck,
} from 'lucide-react';

export const ProposalBuilderModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  leadId: string;
  initialDraft?: Partial<Proposal>;
}> = ({ isOpen, onClose, leadId, initialDraft }) => {
  const { leads, clients, packages, createProposal, currentUser } = useCRM();

  const lead = leads.find((l) => l.id === leadId);
  const client = clients.find((c) => c.id === lead?.clientId);

  const [title, setTitle] = useState(
    initialDraft?.title || `${client?.companyName || 'Client'} - Digital Solution & Implementation Proposal`
  );
  const [selectedPkgId, setSelectedPkgId] = useState<string>(packages[1]?.id || packages[0]?.id || '');
  const [projectOverview, setProjectOverview] = useState(
    initialDraft?.projectOverview ||
      `Nexus Systems is pleased to present this custom implementation proposal for ${client?.companyName}. This solution modernizes your digital infrastructure, enhances customer interactions, and provides high-reliability enterprise scalability.`
  );

  const [requirements, setRequirements] = useState<string[]>(
    initialDraft?.requirements || [
      'Multi-role secure authentication and client self-service portal',
      'Automated billing, invoicing exports, and payment gateway sync',
      'High-converting responsive design optimized for mobile and desktop',
      'GDPR compliance, encrypted cloud database, and enterprise uptime SLA',
    ]
  );

  const [scope, setScope] = useState<string[]>(
    initialDraft?.scope || [
      'Architectural discovery blueprint and database schema design',
      'Custom UI/UX component library and Figma prototypes',
      'Full-stack web application development and API webhooks',
      'Quality assurance testing, security audits, and staging acceptance',
      'Cloud deployment, domain setup, SSL, and post-launch handover',
    ]
  );

  const [deliverables, setDeliverables] = useState<string[]>(
    initialDraft?.deliverables || [
      'Production-ready cloud web platform with 99.9% uptime SLA',
      'Complete intellectual property ownership and Git repository',
      'Comprehensive admin manual and recorded video walkthroughs',
      '60-day post-launch warranty and bug-fix guarantee',
    ]
  );

  // Pricing State
  const activePkg = packages.find((p) => p.id === selectedPkgId) || packages[0];
  const [subtotal, setSubtotal] = useState(activePkg?.price || lead?.expectedValue || 8500);
  const [discount, setDiscount] = useState(500);
  const [taxRate, setTaxRate] = useState(0.1); // 10%
  const [validUntil, setValidUntil] = useState(
    new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0]
  );
  const [terms, setTerms] = useState(
    activePkg?.terms || '40% initial deposit upon kickoff, 30% on beta milestone, 30% upon production deployment.'
  );

  if (!isOpen || !lead || !client) return null;

  const handleSelectPackage = (pkg: Package) => {
    setSelectedPkgId(pkg.id);
    setSubtotal(pkg.price);
    if (pkg.terms) setTerms(pkg.terms);
  };

  const calculatedTax = Math.round((subtotal - discount) * taxRate);
  const total = Math.max(0, subtotal - discount + calculatedTax);

  const handleSaveAndGenerate = async (downloadPDF: boolean = false) => {
    const newProp = await createProposal({
      leadId: lead.id,
      clientId: client.id,
      title,
      projectOverview,
      requirements,
      scope,
      deliverables,
      packageId: selectedPkgId,
      packageName: activePkg?.name,
      subtotal,
      discount,
      tax: calculatedTax,
      total,
      currency: lead.currency || 'USD',
      validUntil,
      terms,
    });

    if (!newProp) return;

    if (downloadPDF) {
      pdfService.downloadProposalPDF(newProp, client, lead, activePkg);
    }

    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Commercial Proposal Builder & PDF Generator"
      subtitle={`Configure packages, scope deliverables, and create signed commercial proposal for ${client.companyName}`}
      maxWidth="4xl"
    >
      <div className="space-y-6">
        {/* Project Title & Overview */}
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Proposal Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-slate-900 font-bold focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Project Overview</label>
            <textarea
              rows={2}
              value={projectOverview}
              onChange={(e) => setProjectOverview(e.target.value)}
              className="w-full text-xs rounded-xl border border-slate-200 p-2.5 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* Package Selector Cards (Section 29, 30) */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-indigo-600 mb-2">
            Select Commercial Package Tier
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {packages.map((pkg) => {
              const isSelected = selectedPkgId === pkg.id;
              return (
                <div
                  key={pkg.id}
                  onClick={() => handleSelectPackage(pkg)}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? 'border-indigo-600 bg-indigo-50/50 shadow-xs ring-2 ring-indigo-500/20'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-slate-900">{pkg.name}</span>
                      {pkg.badge && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-indigo-100 text-indigo-800">
                          {pkg.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-base font-black text-slate-900 mb-1">
                      ${pkg.price.toLocaleString()} <span className="text-xs font-normal text-slate-500">{pkg.currency}</span>
                    </p>
                    <p className="text-[11px] text-slate-500 line-clamp-2">{pkg.description}</p>
                  </div>

                  <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-600 font-semibold">
                    <span>{pkg.deliveryDays} Days Sprint</span>
                    {isSelected && <span className="text-indigo-600 font-bold">Selected ✓</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Scope & Deliverables Checklist */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
            <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-indigo-600" />
              Scope of Work Included
            </h4>
            <div className="space-y-1.5">
              {scope.map((item, idx) => (
                <div key={idx} className="flex items-center gap-2 text-slate-700">
                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="text-[11px] leading-tight">{item}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
            <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              Guaranteed Deliverables
            </h4>
            <div className="space-y-1.5">
              {deliverables.map((item, idx) => (
                <div key={idx} className="flex items-center gap-2 text-slate-700">
                  <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                  <span className="text-[11px] leading-tight">{item}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Financial Breakdown & Terms */}
        <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3 text-xs">
          <h4 className="font-bold text-slate-900">Commercial Terms & Investment Summary</h4>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <span className="text-[10px] font-bold text-slate-500 uppercase block">Subtotal</span>
              <input
                type="number"
                value={subtotal}
                onChange={(e) => setSubtotal(Number(e.target.value) || 0)}
                className="w-full mt-1 px-2.5 py-1.5 rounded-lg border border-slate-200 font-bold text-slate-900"
              />
            </div>

            <div>
              <span className="text-[10px] font-bold text-slate-500 uppercase block">Discount ($)</span>
              <input
                type="number"
                value={discount}
                onChange={(e) => setDiscount(Number(e.target.value) || 0)}
                className="w-full mt-1 px-2.5 py-1.5 rounded-lg border border-slate-200 font-bold text-emerald-600"
              />
            </div>

            <div>
              <span className="text-[10px] font-bold text-slate-500 uppercase block">Tax / VAT (10%)</span>
              <p className="font-bold text-slate-700 mt-2.5">${calculatedTax.toLocaleString()}</p>
            </div>

            <div>
              <span className="text-[10px] font-bold text-slate-500 uppercase block">Net Contract Total</span>
              <p className="font-black text-slate-900 text-base mt-1.5">
                ${total.toLocaleString()} {lead.currency}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Payment Schedule</label>
              <input
                type="text"
                value={terms}
                onChange={(e) => setTerms(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-800"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Offer Valid Until</label>
              <input
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-800"
              />
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
          >
            Cancel
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleSaveAndGenerate(false)}
              className="px-4 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
            >
              Save Proposal Record
            </button>

            <button
              type="button"
              onClick={() => handleSaveAndGenerate(true)}
              className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Generate & Download PDF</span>
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
