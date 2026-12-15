'use client';

import React, { useState } from 'react';
import { useCRM } from '../../context/CRMContext';
import { StatusBadge } from '../common/StatusBadge';
import { Avatar } from '../common/Avatar';
import {
  Clock,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  MessageSquare,
  Phone,
  Mail,
  Check,
} from 'lucide-react';
import { FollowUp } from '../../types/crm';

export const FollowUpsPage: React.FC<{
  onSelectLead: (leadId: string) => void;
}> = ({ onSelectLead }) => {
  const { followUps, leads, clients, users, channelSources, completeFollowUp, rescheduleFollowUp, currentUser, can } = useCRM();
  const channelName = (id: string) => channelSources.find((c) => c.id === id)?.name || 'Follow-up';

  const [activeTab, setActiveTab] = useState<'TODAY' | 'UPCOMING' | 'OVERDUE' | 'COMPLETED'>('TODAY');
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [newDate, setNewDate] = useState('');
  const [newTime, setNewTime] = useState('15:00');

  const isAdmin = can('leads:view_all');
  const canManage = can('followups:manage');

  // Filter for role
  const userFollowUps = followUps.filter((f) => {
    if (!isAdmin && f.assignedToId !== currentUser.id) return false;
    return true;
  });

  const todayStr = new Date().toISOString().split('T')[0];

  const todaysItems = userFollowUps.filter(
    (f) => f.scheduledAt.startsWith(todayStr) && f.status !== 'COMPLETED'
  );
  const overdueItems = userFollowUps.filter((f) => f.status === 'OVERDUE');
  const upcomingItems = userFollowUps.filter(
    (f) => !f.scheduledAt.startsWith(todayStr) && f.status === 'SCHEDULED' && f.scheduledAt > todayStr
  );
  const completedItems = userFollowUps.filter((f) => f.status === 'COMPLETED');

  const getItemsForTab = () => {
    switch (activeTab) {
      case 'TODAY':
        return todaysItems;
      case 'OVERDUE':
        return overdueItems;
      case 'UPCOMING':
        return upcomingItems;
      case 'COMPLETED':
        return completedItems;
    }
  };

  const currentItems = getItemsForTab();

  const handleSaveReschedule = (fuId: string) => {
    if (!newDate) return;
    rescheduleFollowUp(fuId, newDate, newTime);
    setRescheduleId(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Follow-Ups Manager</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage scheduled client touchpoints, phone calls, and automated reminders
          </p>
        </div>
      </div>

      {/* Clean Segmented Tab Control */}
      <div className="flex items-center p-0.5 bg-slate-100 rounded-lg text-xs font-medium self-start overflow-x-auto max-w-full">
        {[
          { id: 'TODAY', label: "Today's Due", count: todaysItems.length },
          { id: 'OVERDUE', label: 'Overdue', count: overdueItems.length, alert: overdueItems.length > 0 },
          { id: 'UPCOMING', label: 'Upcoming', count: upcomingItems.length },
          { id: 'COMPLETED', label: 'Completed', count: completedItems.length },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`px-3.5 py-1.5 rounded-md transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-white text-slate-900 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>{tab.label}</span>
            <span
              className={`text-[10px] font-mono tabular-nums px-1.5 py-0.2 rounded-full ${
                tab.alert
                  ? 'bg-rose-100 text-rose-700 font-bold'
                  : 'bg-slate-200 text-slate-700'
              }`}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Items List */}
      <div className="space-y-3">
        {currentItems.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400 bg-white rounded-xl border border-dashed border-slate-200">
            No follow-ups in this queue.
          </div>
        ) : (
          currentItems.map((fu) => {
            const lead = leads.find((l) => l.id === fu.leadId);
            const client = clients.find((c) => c.id === lead?.clientId);
            const salesperson = users.find((u) => u.id === fu.assignedToId);
            const isRescheduling = rescheduleId === fu.id;

            return (
              <div
                key={fu.id}
                className="p-4 bg-white rounded-xl border border-slate-200/90 shadow-xs space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 border border-slate-200/60">
                      <MessageSquare className="w-4 h-4 text-indigo-600" />
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-xs font-semibold text-slate-900">{client?.companyName}</h4>
                        <span className="text-[11px] text-slate-400">· {client?.name}</span>
                        {lead && <StatusBadge statusId={lead.statusId} />}
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">{fu.notes}</p>
                    </div>
                  </div>

                  {/* Scheduled Time & Salesperson */}
                  <div className="flex items-center gap-4 text-xs shrink-0 self-start sm:self-auto">
                    <div>
                      <span className="text-[10px] text-slate-400 font-medium block">Scheduled For</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-800">
                        {new Date(fu.scheduledAt).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Avatar name={salesperson?.name || 'Sales'} avatarUrl={salesperson?.avatar} size="sm" />
                      <span className="text-slate-700 hidden sm:inline text-xs">
                        {salesperson?.name?.split(' ')[0]}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Pre-drafted message preview if exists */}
                {fu.message && (
                  <div className="p-2.5 bg-slate-50 rounded-lg text-xs text-slate-700 border border-slate-100">
                    <span className="text-slate-400 font-medium mr-1.5">Message template:</span>
                    <span>"{fu.message}"</span>
                  </div>
                )}

                {/* Reschedule Inline Form */}
                {isRescheduling && (
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex flex-wrap items-center gap-2.5 text-xs">
                    <span className="font-semibold text-slate-700">Reschedule To:</span>
                    <input
                      type="date"
                      value={newDate}
                      onChange={(e) => setNewDate(e.target.value)}
                      className="px-2 py-1 bg-white border border-slate-200 rounded-md text-slate-800"
                    />
                    <input
                      type="time"
                      value={newTime}
                      onChange={(e) => setNewTime(e.target.value)}
                      className="px-2 py-1 bg-white border border-slate-200 rounded-md text-slate-800"
                    />
                    <button
                      onClick={() => handleSaveReschedule(fu.id)}
                      className="px-3 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded-md font-semibold cursor-pointer"
                    >
                      Confirm
                    </button>
                    <button
                      onClick={() => setRescheduleId(null)}
                      className="px-2 py-1 text-slate-500 hover:text-slate-700 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}

                {/* Action Buttons Toolbar */}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-400 font-medium">
                    Channel: {channelName(fu.channelId)}
                  </span>

                  <div className="flex items-center gap-2">
                    {canManage && fu.status !== 'COMPLETED' && (
                      <>
                        <button
                          onClick={() => completeFollowUp(fu.id)}
                          className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 rounded-md text-xs font-semibold cursor-pointer transition-colors"
                        >
                          Complete
                        </button>
                        <button
                          onClick={() => {
                            setRescheduleId(fu.id);
                            setNewDate(fu.scheduledAt.split('T')[0]);
                          }}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md text-xs font-medium cursor-pointer transition-colors"
                        >
                          Reschedule
                        </button>
                      </>
                    )}

                    {lead && (
                      <button
                        onClick={() => onSelectLead(lead.id)}
                        className="px-2.5 py-1 text-indigo-600 hover:text-indigo-800 rounded-md text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <span>Open Lead</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
