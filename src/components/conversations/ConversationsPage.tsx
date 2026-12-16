'use client';

import React, { useState } from 'react';
import { useCRM } from '../../context/CRMContext';
import { MessageComposer } from '../lead-detail/MessageComposer';
import { Avatar } from '../common/Avatar';
import {
  Search,
  ArrowRight,
} from 'lucide-react';

export const ConversationsPage: React.FC<{
  onSelectLead: (leadId: string) => void;
}> = ({ onSelectLead }) => {
  const { leads, clients, messages, currentUser, channelSources } = useCRM();
  const channelOptions = channelSources.filter((c) => c.active && c.canBeChannel);
  const channelName = (id?: string) => channelSources.find((c) => c.id === id)?.name || '—';

  const [activeChannelFilter, setActiveChannelFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLeadId, setSelectedLeadId] = useState<string>(leads[0]?.id || 'lead-1024');

  const selectedLead = leads.find((l) => l.id === selectedLeadId) || leads[0];
  const selectedClient = clients.find((c) => c.id === selectedLead?.clientId);

  // Group latest conversations
  const leadConversations = leads.map((lead) => {
    const client = clients.find((c) => c.id === lead.clientId);
    const leadMsgs = messages.filter((m) => m.leadId === lead.id);
    const latestMsg = leadMsgs[leadMsgs.length - 1];

    return {
      lead,
      client,
      latestMsg,
      totalMsgs: leadMsgs.length,
    };
  });

  const filteredConversations = leadConversations.filter((item) => {
    if (activeChannelFilter !== 'ALL' && item.latestMsg?.channelId !== activeChannelFilter) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const comp = item.client?.companyName?.toLowerCase() || '';
      const name = item.client?.name?.toLowerCase() || '';
      const msg = item.latestMsg?.message?.toLowerCase() || '';
      return comp.includes(q) || name.includes(q) || msg.includes(q);
    }
    return true;
  });

  const activeMessages = messages.filter((m) => m.leadId === selectedLead?.id);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="pb-2 border-b border-slate-200/80">
        <h2 className="text-xl font-bold text-slate-900 tracking-tight">Sales Conversations</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Unified communication across WhatsApp, Email, Portal, and phone logs
        </p>
      </div>

      {/* Main Inbox Container */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[640px]">
        {/* Left Side: Conversation List (4 cols) */}
        <div className="lg:col-span-4 border-r border-slate-200 flex flex-col">
          {/* Search & Channel Filters */}
          <div className="p-3 border-b border-slate-100 space-y-2 bg-slate-50/50">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search conversations..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full text-xs rounded-lg border border-slate-200 pl-8 pr-3 py-1.5 text-slate-900 bg-white placeholder:text-slate-400 focus:outline-hidden focus:border-slate-400"
              />
            </div>

            {/* Clean Segmented Channel Filter */}
            <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-lg text-xs font-medium overflow-x-auto">
              <button
                onClick={() => setActiveChannelFilter('ALL')}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer shrink-0 ${
                  activeChannelFilter === 'ALL'
                    ? 'bg-white text-slate-900 shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                all
              </button>
              {channelOptions.map((ch) => (
                <button
                  key={ch.id}
                  onClick={() => setActiveChannelFilter(ch.id)}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer shrink-0 ${
                    activeChannelFilter === ch.id
                      ? 'bg-white text-slate-900 shadow-xs font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {ch.name}
                </button>
              ))}
            </div>
          </div>

          {/* Conversations Scrollable List */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {filteredConversations.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No matching conversations
              </div>
            ) : (
              filteredConversations.map((item) => {
                const isSelected = item.lead.id === selectedLead?.id;

                return (
                  <div
                    key={item.lead.id}
                    onClick={() => setSelectedLeadId(item.lead.id)}
                    className={`p-3.5 transition-colors cursor-pointer hover:bg-slate-50 ${
                      isSelected ? 'bg-indigo-50/60 border-l-2 border-indigo-600' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <h4 className="text-xs font-semibold text-slate-900 truncate">
                        {item.client?.companyName}
                      </h4>
                      <span className="text-[10px] text-slate-400 font-mono tabular-nums">
                        {item.latestMsg ? new Date(item.latestMsg.messageAt).toLocaleDateString([], { month: 'short', day: 'numeric' }) : ''}
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-500 truncate mb-1">
                      {item.client?.name} · {item.lead.leadNumber}
                    </p>

                    <p className="text-xs text-slate-600 line-clamp-1">
                      {item.latestMsg ? item.latestMsg.message : 'No messages yet.'}
                    </p>

                    <div className="mt-2 flex items-center justify-between text-[11px]">
                      <span className="text-slate-400 capitalize">
                        {item.latestMsg ? channelName(item.latestMsg.channelId) : 'No messages'}
                      </span>
                      <span className="text-slate-500 font-mono tabular-nums">{item.totalMsgs} msgs</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Side: Active Chat Thread & Quick Composer (8 cols) */}
        <div className="lg:col-span-8 flex flex-col bg-slate-50/40">
          {/* Active Conversation Header */}
          <div className="p-4 border-b border-slate-200 bg-white flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Avatar name={selectedClient?.name || 'Client'} size="md" />
              <div>
                <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <span>{selectedClient?.companyName}</span>
                  <span className="text-xs text-slate-400 font-normal">· {selectedClient?.name}</span>
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedClient?.email} · {selectedClient?.phone}
                </p>
              </div>
            </div>

            <button
              onClick={() => onSelectLead(selectedLead.id)}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 text-xs font-medium rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Lead Workspace</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Messages Feed */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-[440px]">
            {activeMessages.length === 0 ? (
              <div className="py-16 text-center text-xs text-slate-400">
                No messages logged yet for {selectedClient?.companyName}. Send your first outreach below.
              </div>
            ) : (
              activeMessages.map((msg) => {
                const isClient = msg.senderType === 'CLIENT';
                const isAI = msg.aiGenerated;

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isClient ? 'items-start' : 'items-end'}`}
                  >
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mb-1 px-1">
                      <span>{isClient ? selectedClient?.name : isAI ? 'DealForge AI' : currentUser.name}</span>
                      <span>·</span>
                      <span className="font-mono tabular-nums">
                        {new Date(msg.messageAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      <span>· {channelName(msg.channelId)}</span>
                    </div>

                    <div
                      className={`max-w-md p-3 rounded-lg text-xs leading-relaxed shadow-2xs ${
                        isClient
                          ? 'bg-white text-slate-900 border border-slate-200/90'
                          : isAI
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-900 text-white'
                      }`}
                    >
                      {msg.message}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Bottom Message Composer */}
          <div className="p-4 border-t border-slate-200 bg-white">
            <MessageComposer leadId={selectedLead.id} />
          </div>
        </div>
      </div>
    </div>
  );
};
