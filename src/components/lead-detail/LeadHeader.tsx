'use client';

import React, { useState } from 'react';
import { useCRM } from '../../context/CRMContext';
import { StatusBadge, PriorityBadge } from '../common/StatusBadge';
import { Avatar } from '../common/Avatar';
import {
  ArrowLeft,
  MessageSquare,
  Calendar,
  Mic,
  FileText,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { AssignLeadModal } from '../leads/AssignLeadModal';

export const LeadHeader: React.FC<{
  leadId: string;
  onBack: () => void;
  onOpenMessage: () => void;
  onOpenFollowUp: () => void;
  onOpenAudioUpload: () => void;
  onOpenProposalBuilder: () => void;
  onOpenAIAssistant: () => void;
}> = ({
  leadId,
  onBack,
  onOpenMessage,
  onOpenFollowUp,
  onOpenAudioUpload,
  onOpenProposalBuilder,
  onOpenAIAssistant,
}) => {
  const { leads, clients, countries, services, channelSources, users, leadStatuses, changeLeadStatus, currentUser, can } = useCRM();
  const [assignModalOpen, setAssignModalOpen] = useState(false);

  const lead = leads.find((l) => l.id === leadId);
  if (!lead) return null;

  const client = clients.find((c) => c.id === lead.clientId);
  const country = countries.find((co) => co.id === client?.countryId);
  const service = services.find((s) => s.id === lead.serviceId);
  const source = channelSources.find((src) => src.id === lead.sourceId);
  const salesperson = users.find((u) => u.id === lead.assignedToId);
  const canUpdate = can('leads:update');
  const canAssign = can('leads:assign');
  const canMessage = can('messages:send');
  const canFollowUp = can('followups:manage');
  const canMeeting = can('meetings:manage');
  const canProposal = can('proposals:create');
  const canAI = can('ai:use');

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs p-4 sm:p-5 space-y-4">
      {/* Top Row: Back button, Lead ID, Deal Title, and Stage Mover */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
            title="Back to Leads"
            aria-label="Back to leads list"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-slate-500 font-semibold">{lead.leadNumber}</span>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                {client?.companyName}
              </h1>
              <StatusBadge statusId={lead.statusId} />
              <PriorityBadge priority={lead.priority} />
            </div>
            <p className="text-xs text-slate-500 truncate max-w-lg mt-0.5">{lead.title}</p>
          </div>
        </div>

        {/* Stage Selector & Reassign */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <select
            value={lead.statusId}
            onChange={(e) => changeLeadStatus(lead.id, e.target.value)}
            disabled={!canUpdate}
            className="text-xs font-semibold rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-800 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {leadStatuses.map((st) => (
              <option key={st.id} value={st.id}>
                {st.name}
              </option>
            ))}
          </select>

          {canAssign && (
            <button
              onClick={() => setAssignModalOpen(true)}
              className="text-xs font-medium px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 flex items-center gap-1 cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5 text-slate-500" />
              <span>Reassign</span>
            </button>
          )}
        </div>
      </div>

      {/* Meta Strip & Action Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
        {/* Deal Attributes Strip */}
        <div className="flex flex-wrap items-center gap-3 text-slate-600">
          <span className="font-bold text-slate-900 font-mono tabular-nums text-sm">
            ${lead.expectedValue.toLocaleString()} {lead.currency}
          </span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span>{country?.flag} {country?.name}</span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span>{service?.name}</span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span className="flex items-center gap-1">
            <Avatar name={salesperson?.name || 'Sales'} avatarUrl={salesperson?.avatar} size="sm" />
            <span className="font-medium text-slate-800">{salesperson?.name}</span>
          </span>
        </div>

        {/* Quick Action Buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          {canMessage && (
            <button
              onClick={onOpenMessage}
              className="px-2.5 py-1 text-xs font-medium text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5 text-slate-500" />
              <span>Message</span>
            </button>
          )}

          {canFollowUp && (
            <button
              onClick={onOpenFollowUp}
              className="px-2.5 py-1 text-xs font-medium text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              <span>Follow-up</span>
            </button>
          )}

          {canMeeting && (
            <button
              onClick={onOpenAudioUpload}
              className="px-2.5 py-1 text-xs font-medium text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5 text-slate-500" />
              <span>Audio Meeting</span>
            </button>
          )}

          {canProposal && (
            <button
              onClick={onOpenProposalBuilder}
              className="px-2.5 py-1 text-xs font-medium text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-slate-500" />
              <span>Proposal</span>
            </button>
          )}

          {canAI && (
            <button
              onClick={onOpenAIAssistant}
              className="px-2.5 py-1 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/80 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
              <span>AI Copilot</span>
            </button>
          )}
        </div>
      </div>

      <AssignLeadModal
        isOpen={assignModalOpen}
        onClose={() => setAssignModalOpen(false)}
        leadId={lead.id}
      />
    </div>
  );
};
