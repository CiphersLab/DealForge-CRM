'use client';

import React, { useState } from 'react';
import { useCRM } from '../../context/CRMContext';
import { LeadHeader } from './LeadHeader';
import { CommunicationTimeline } from './CommunicationTimeline';
import { MessageComposer } from './MessageComposer';
import { LeadInfoPanel } from './LeadInfoPanel';
import { AiSalesAssistant } from './AiSalesAssistant';
import { MeetingAudioUploader } from './MeetingAudioUploader';
import { FollowUpManagerModal } from './FollowUpManager';
import { ProposalBuilderModal } from '../proposals/ProposalBuilderModal';
import { ProposalViewModal } from '../proposals/ProposalViewModal';
import { Proposal } from '../../types/crm';
import { pdfService } from '../../services/pdfService';
import {
  MessageSquare,
  Sparkles,
  FileText,
  User,
  Plus,
  Eye,
  Download,
  Building,
  Phone,
  Mail,
  Globe,
  Calendar,
  Trash2,
} from 'lucide-react';

export const LeadDetailPage: React.FC<{
  leadId: string;
  onBack: () => void;
}> = ({ leadId, onBack }) => {
  const { leads, clients, countries, services, proposals, packages, followUps, channelSources, can, deleteProposal } = useCRM();
  const channelName = (id: string) => channelSources.find((c) => c.id === id)?.name || 'Follow-up';

  const [activeTab, setActiveTab] = useState<'timeline' | 'copilot' | 'proposals' | 'profile'>('timeline');
  const [composerInitialText, setComposerInitialText] = useState('');

  // Modals
  const [audioModalOpen, setAudioModalOpen] = useState(false);
  const [followUpModalOpen, setFollowUpModalOpen] = useState(false);
  const [proposalBuilderOpen, setProposalBuilderOpen] = useState(false);
  const [proposalDraft, setProposalDraft] = useState<Partial<Proposal> | undefined>(undefined);
  const [selectedProposalToView, setSelectedProposalToView] = useState<Proposal | null>(null);

  const lead = leads.find((l) => l.id === leadId);
  const client = clients.find((c) => c.id === lead?.clientId);
  const country = countries.find((co) => co.id === client?.countryId);
  const service = services.find((s) => s.id === lead?.serviceId);

  if (!lead || !client) {
    return (
      <div className="p-8 text-center text-slate-500 bg-white rounded-xl border border-slate-200">
        <p className="text-sm font-semibold">Lead not found or has been archived.</p>
        <button
          onClick={onBack}
          className="mt-4 px-4 py-2 text-xs font-bold text-indigo-600 hover:underline cursor-pointer"
        >
          Return to Leads Directory
        </button>
      </div>
    );
  }

  const leadProposals = proposals.filter((p) => p.leadId === lead.id);
  const leadFollowUps = followUps.filter((f) => f.leadId === lead.id && f.status !== 'COMPLETED');

  const handleInsertToComposer = (text: string) => {
    setComposerInitialText(text);
    setActiveTab('timeline');
  };

  const handleDownloadPDF = (p: Proposal) => {
    const pkg = packages.find((pk) => pk.id === p.packageId);
    pdfService.downloadProposalPDF(p, client, lead, pkg);
  };

  const handleDeleteProposal = async (p: Proposal) => {
    if (!window.confirm(`Delete proposal ${p.proposalNumber}? This cannot be undone.`)) return;
    await deleteProposal(p.id);
    if (selectedProposalToView?.id === p.id) setSelectedProposalToView(null);
  };

  return (
    <div className="space-y-5">
      {/* 1. Top Header Component with Quick Actions & Meta */}
      <LeadHeader
        leadId={lead.id}
        onBack={onBack}
        onOpenMessage={() => setActiveTab('timeline')}
        onOpenFollowUp={() => setFollowUpModalOpen(true)}
        onOpenAudioUpload={() => setAudioModalOpen(true)}
        onOpenProposalBuilder={() => {
          setProposalDraft(undefined);
          setProposalBuilderOpen(true);
        }}
        onOpenAIAssistant={() => setActiveTab('copilot')}
      />

      {/* 2. Workspace Navigation Segmented Tabs */}
      <div className="flex items-center gap-1 border-b border-slate-200 pb-2 text-xs font-medium overflow-x-auto">
        <button
          onClick={() => setActiveTab('timeline')}
          className={`px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'timeline'
              ? 'bg-slate-900 text-white font-semibold shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>Timeline & Messages</span>
        </button>

        {can('ai:use') && (
          <button
            onClick={() => setActiveTab('copilot')}
            className={`px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'copilot'
                ? 'bg-slate-900 text-white font-semibold shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            <span>AI Sales Copilot</span>
          </button>
        )}

        {can('proposals:view') && (
          <button
            onClick={() => setActiveTab('proposals')}
            className={`px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'proposals'
                ? 'bg-slate-900 text-white font-semibold shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Proposals & Quotes ({leadProposals.length})</span>
          </button>
        )}

        <button
          onClick={() => setActiveTab('profile')}
          className={`px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'profile'
              ? 'bg-slate-900 text-white font-semibold shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <User className="w-3.5 h-3.5" />
          <span>Client Profile & Etiquette</span>
        </button>
      </div>

      {/* 3. Tab Contents */}
      {activeTab === 'timeline' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main timeline + composer (2 cols) */}
          <div className="lg:col-span-2 space-y-4">
            {can('messages:send') && (
              <MessageComposer
                leadId={lead.id}
                initialMessage={composerInitialText}
                onMessageSent={() => setComposerInitialText('')}
                onOpenCopilot={() => setActiveTab('copilot')}
              />
            )}

            <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs p-5">
              <CommunicationTimeline
                leadId={lead.id}
                onOpenProposalView={(p) => setSelectedProposalToView(p)}
              />
            </div>
          </div>

          {/* Quick Client Sidebar Info (1 col) */}
          <div className="space-y-4">
            {/* Quick Contact Card */}
            <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs p-4 space-y-3">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Quick Contact
              </h3>

              <div className="space-y-2 text-xs">
                <div className="flex items-center gap-2 text-slate-700">
                  <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="font-semibold">{client.name}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-700">
                  <Building className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{client.companyName}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-700">
                  <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <a href={`mailto:${client.email}`} className="text-indigo-600 hover:underline truncate">
                    {client.email}
                  </a>
                </div>
                <div className="flex items-center gap-2 text-slate-700">
                  <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{client.phone}</span>
                </div>
                {country && (
                  <div className="flex items-center gap-2 text-slate-700">
                    <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>
                      {country.flag} {country.name} · {client.timezone}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Cultural Communication Tips */}
            {country && (
              <div className="bg-slate-50/80 rounded-xl border border-slate-200/90 p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm">{country.flag}</span>
                  <h4 className="text-xs font-bold text-slate-900">Communication Etiquette</h4>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {country.communicationGuidelines}
                </p>
                <div className="pt-2 border-t border-slate-200/60 text-[11px] text-slate-500">
                  <span>Preferred tone: </span>
                  <strong className="text-slate-800 font-semibold">{country.tone}</strong>
                </div>
              </div>
            )}

            {/* Scheduled Follow-ups for this lead */}
            <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-900">Scheduled Follow-ups</h4>
                {can('followups:manage') && (
                  <button
                    onClick={() => setFollowUpModalOpen(true)}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                  >
                    + Add
                  </button>
                )}
              </div>

              {leadFollowUps.length === 0 ? (
                <p className="text-xs text-slate-400 py-1">No pending follow-ups</p>
              ) : (
                <div className="space-y-1.5">
                  {leadFollowUps.map((fu) => (
                    <div
                      key={fu.id}
                      className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-xs flex items-center justify-between"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-slate-800 truncate">{fu.notes || 'Client Follow-up'}</p>
                        <p className="text-[11px] text-slate-400 font-mono tabular-nums">{fu.scheduledAt}</p>
                      </div>
                      <span className="text-[10px] font-semibold text-slate-500 bg-white border border-slate-200 px-1.5 py-0.5 rounded capitalize">
                        {channelName(fu.channelId)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'copilot' && (
        <div className="space-y-6">
          <AiSalesAssistant
            leadId={lead.id}
            onInsertToComposer={handleInsertToComposer}
            onOpenProposalWithDraft={(draft) => {
              setProposalDraft(draft);
              setProposalBuilderOpen(true);
            }}
          />
        </div>
      )}

      {activeTab === 'proposals' && (
        <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Proposals for {client.companyName}</h3>
              <p className="text-xs text-slate-500">Commercial agreements and quotations generated for this deal</p>
            </div>

            {can('proposals:create') && (
              <button
                onClick={() => {
                  setProposalDraft(undefined);
                  setProposalBuilderOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Proposal</span>
              </button>
            )}
          </div>

          {leadProposals.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl space-y-3">
              <p>No proposals created for this deal yet.</p>
              {can('proposals:create') && (
                <button
                  onClick={() => setProposalBuilderOpen(true)}
                  className="px-3.5 py-1.5 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors cursor-pointer"
                >
                  Draft First Commercial Proposal
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {leadProposals.map((p) => {
                const pkg = packages.find((pk) => pk.id === p.packageId);

                return (
                  <div key={p.id} className="py-3.5 flex items-center justify-between text-xs">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-slate-500 font-semibold">{p.proposalNumber}</span>
                        <span className="font-bold text-slate-900">{p.title}</span>
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700">
                          {p.status}
                        </span>
                      </div>
                      <p className="text-slate-500">
                        {pkg?.name} · Value: <strong className="text-slate-800 font-mono">${p.total.toLocaleString()} {p.currency}</strong>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setSelectedProposalToView(p)}
                        className="px-2.5 py-1 rounded-md text-xs font-medium text-slate-700 hover:bg-slate-100 border border-slate-200 transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Preview</span>
                      </button>

                      <button
                        onClick={() => handleDownloadPDF(p)}
                        className="px-2.5 py-1 rounded-md text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>PDF</span>
                      </button>

                      {can('proposals:delete') && (
                        <button
                          onClick={() => handleDeleteProposal(p)}
                          className="px-2.5 py-1 rounded-md text-xs font-medium text-rose-600 hover:bg-rose-50 border border-rose-200 transition-colors flex items-center gap-1 cursor-pointer"
                          title="Delete proposal"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'profile' && (
        <div className="space-y-6">
          <LeadInfoPanel leadId={lead.id} />
        </div>
      )}

      {/* Audio Meeting Upload Modal */}
      <MeetingAudioUploader
        isOpen={audioModalOpen}
        onClose={() => setAudioModalOpen(false)}
        leadId={lead.id}
      />

      {/* Follow-up Scheduler Modal */}
      <FollowUpManagerModal
        isOpen={followUpModalOpen}
        onClose={() => setFollowUpModalOpen(false)}
        leadId={lead.id}
      />

      {/* Proposal Builder Modal */}
      <ProposalBuilderModal
        key={`${lead.id}-${proposalBuilderOpen}`}
        isOpen={proposalBuilderOpen}
        onClose={() => setProposalBuilderOpen(false)}
        leadId={lead.id}
        initialDraft={proposalDraft}
      />

      {/* Proposal View / Print Modal */}
      <ProposalViewModal
        isOpen={!!selectedProposalToView}
        onClose={() => setSelectedProposalToView(null)}
        proposal={selectedProposalToView}
      />
    </div>
  );
};
