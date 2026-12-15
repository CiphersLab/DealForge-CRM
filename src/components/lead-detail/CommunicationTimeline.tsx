'use client';

import React, { useState } from 'react';
import { useCRM } from '../../context/CRMContext';
import { Avatar } from '../common/Avatar';
import {
  MessageSquare,
  Sparkles,
  Phone,
  FileText,
  Clock,
  CheckCircle2,
  FileAudio,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  Play,
} from 'lucide-react';
import { Message, Meeting, Proposal, FollowUp, LeadActivity } from '../../types/crm';

export const CommunicationTimeline: React.FC<{
  leadId: string;
  onOpenProposalView: (proposal: Proposal) => void;
}> = ({ leadId, onOpenProposalView }) => {
  const { messages, meetings, proposals, followUps, activities, users, clients, leads, channelSources } = useCRM();
  const channelName = (id: string) => channelSources.find((c) => c.id === id)?.name || 'Channel';

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedMeetingId, setExpandedMeetingId] = useState<string | null>(null);

  const lead = leads.find((l) => l.id === leadId);
  const client = clients.find((c) => c.id === lead?.clientId);

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  type TimelineItem =
    | { kind: 'MESSAGE'; data: Message; timestamp: string }
    | { kind: 'MEETING'; data: Meeting; timestamp: string }
    | { kind: 'PROPOSAL'; data: Proposal; timestamp: string }
    | { kind: 'FOLLOW_UP'; data: FollowUp; timestamp: string }
    | { kind: 'ACTIVITY'; data: LeadActivity; timestamp: string };

  const leadMessages = messages.filter((m) => m.leadId === leadId);
  const leadMeetings = meetings.filter((m) => m.leadId === leadId);
  const leadProposals = proposals.filter((p) => p.leadId === leadId);
  const leadFollowUps = followUps.filter((f) => f.leadId === leadId);
  const leadActivities = activities.filter((a) => a.leadId === leadId);

  const allItems: TimelineItem[] = [
    ...leadMessages.map((m) => ({ kind: 'MESSAGE' as const, data: m, timestamp: m.messageAt })),
    ...leadMeetings.map((m) => ({ kind: 'MEETING' as const, data: m, timestamp: m.createdAt })),
    ...leadProposals.map((p) => ({ kind: 'PROPOSAL' as const, data: p, timestamp: p.createdAt })),
    ...leadFollowUps.map((f) => ({ kind: 'FOLLOW_UP' as const, data: f, timestamp: f.createdAt })),
    ...leadActivities.map((a) => ({ kind: 'ACTIVITY' as const, data: a, timestamp: a.createdAt })),
  ];

  allItems.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
        <h3 className="text-sm font-bold text-slate-900">Activity History</h3>
        <span className="text-xs text-slate-500 font-mono tabular-nums">{allItems.length} events</span>
      </div>

      {allItems.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-xl border border-dashed border-slate-200">
          No communication logged yet. Send a message below.
        </div>
      ) : (
        <div className="relative border-l border-slate-200 ml-3 space-y-4 pb-4">
          {allItems.map((item) => {
            const dateStr = new Date(item.timestamp).toLocaleString([], {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });

            // 1. MESSAGE EVENT
            if (item.kind === 'MESSAGE') {
              const msg = item.data;
              const isClient = msg.senderType === 'CLIENT';
              const isAI = msg.aiGenerated;
              const sender = isClient
                ? client?.name || 'Client'
                : users.find((u) => u.id === msg.senderId)?.name || 'Sales';

              return (
                <div key={msg.id} className="relative pl-5 group">
                  <span
                    className={`absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full border-2 border-white ${
                      isClient
                        ? 'bg-blue-500'
                        : isAI
                        ? 'bg-indigo-600 ring-2 ring-indigo-200'
                        : 'bg-emerald-500'
                    }`}
                  />

                  <div
                    className={`p-3.5 rounded-xl border transition-colors ${
                      isAI
                        ? 'bg-indigo-50/40 border-indigo-200/80'
                        : isClient
                        ? 'bg-white border-slate-200'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">{sender}</span>
                        <span className="text-slate-400">via {channelName(msg.channelId)}</span>
                        {isAI && (
                          <span className="text-[10px] font-semibold text-indigo-700 bg-indigo-100/70 px-1.5 py-0.2 rounded">
                            AI
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-slate-400">
                        <span className="text-[11px] font-mono tabular-nums">{dateStr}</span>
                        <button
                          onClick={() => handleCopy(msg.id, msg.message)}
                          className="hover:text-slate-700 cursor-pointer"
                          title="Copy message"
                        >
                          {copiedId === msg.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">
                      {msg.message}
                    </p>
                  </div>
                </div>
              );
            }

            // 2. MEETING & AUDIO EVENT
            if (item.kind === 'MEETING') {
              const m = item.data;
              const isExpanded = expandedMeetingId === m.id;

              return (
                <div key={m.id} className="relative pl-5">
                  <span className="absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full bg-rose-500 border-2 border-white" />

                  <div className="p-3.5 bg-white rounded-xl border border-slate-200 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <FileAudio className="w-4 h-4 text-rose-600" />
                        <span className="font-bold text-slate-900">{m.title}</span>
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-slate-400">{dateStr}</span>
                    </div>

                    {m.summary && (
                      <p className="text-slate-700 leading-relaxed bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                        {m.summary}
                      </p>
                    )}

                    {m.transcriptText && (
                      <div>
                        <button
                          onClick={() => setExpandedMeetingId(isExpanded ? null : m.id)}
                          className="text-indigo-600 hover:text-indigo-800 font-medium flex items-center gap-1 cursor-pointer"
                        >
                          <span>{isExpanded ? 'Hide Transcript' : 'View Full Transcript'}</span>
                          {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                        </button>

                        {isExpanded && (
                          <div className="mt-2 p-2.5 bg-slate-900 text-slate-200 rounded-lg font-mono text-[11px] leading-relaxed max-h-40 overflow-y-auto whitespace-pre-wrap">
                            {m.transcriptText}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            }

            // 3. PROPOSAL EVENT
            if (item.kind === 'PROPOSAL') {
              const p = item.data;

              return (
                <div key={p.id} className="relative pl-5">
                  <span className="absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full bg-emerald-600 border-2 border-white" />

                  <div className="p-3 bg-white rounded-xl border border-slate-200 flex items-center justify-between text-xs gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">
                          {p.proposalNumber} — {p.title}
                        </p>
                        <p className="text-slate-500 font-mono tabular-nums">
                          ${p.total.toLocaleString()} {p.currency} • Status: {p.status}
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={() => onOpenProposalView(p)}
                      className="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg shrink-0 cursor-pointer"
                    >
                      View PDF
                    </button>
                  </div>
                </div>
              );
            }

            // 4. FOLLOW-UP EVENT
            if (item.kind === 'FOLLOW_UP') {
              const fu = item.data;
              const isCompleted = fu.status === 'COMPLETED';

              return (
                <div key={fu.id} className="relative pl-5">
                  <span
                    className={`absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full border-2 border-white ${
                      isCompleted ? 'bg-emerald-500' : 'bg-purple-500'
                    }`}
                  />

                  <div className="p-3 bg-white rounded-xl border border-slate-200 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-purple-600" />
                      <div>
                        <span className="font-semibold text-slate-900">Follow-up: {channelName(fu.channelId)}</span>
                        <p className="text-slate-500">{fu.notes}</p>
                      </div>
                    </div>
                    <span className="font-mono tabular-nums text-slate-400 text-[11px]">{dateStr}</span>
                  </div>
                </div>
              );
            }

            // 5. ACTIVITY / STATUS EVENT
            const act = item.data as LeadActivity;
            return (
              <div key={act.id} className="relative pl-5">
                <span className="absolute -left-[4px] top-1.5 w-2 h-2 rounded-full bg-slate-300" />
                <div className="text-xs text-slate-600 flex items-center justify-between">
                  <span className="text-slate-700">{act.description}</span>
                  <span className="text-[11px] text-slate-400 font-mono tabular-nums shrink-0 ml-2">{dateStr}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
