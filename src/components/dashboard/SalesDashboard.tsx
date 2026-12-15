'use client';

import React, { useState } from 'react';
import { useCRM } from '../../context/CRMContext';
import { StatusBadge, PriorityBadge } from '../common/StatusBadge';
import {
  Sparkles,
  Clock,
  CheckCircle2,
  Users,
  ArrowRight,
  FileText,
  CheckSquare,
  Square,
  Zap,
} from 'lucide-react';

export const SalesDashboard: React.FC<{
  onSelectLead: (leadId: string) => void;
  onNavigate: (view: string) => void;
}> = ({ onSelectLead, onNavigate }) => {
  const { currentUser, leads, clients, followUps, leadStatuses } = useCRM();
  const statusById = Object.fromEntries(leadStatuses.map((st) => [st.id, st]));
  const isOpenLead = (l: (typeof leads)[number]) => !statusById[l.statusId]?.isClosed;
  const isWonLead = (l: (typeof leads)[number]) => Boolean(statusById[l.statusId]?.isWon);
  const isNewStage = (l: (typeof leads)[number]) => {
    const st = statusById[l.statusId];
    return Boolean(st && (st.isDefault || st.systemKey === 'NEW' || st.systemKey === 'ASSIGNED'));
  };

  // My filtered leads
  const myLeads = leads.filter((l) => l.assignedToId === currentUser.id);
  const myNewLeads = myLeads.filter(isNewStage);
  const myActiveLeads = myLeads.filter(isOpenLead);
  const myConfirmedLeads = myLeads.filter(isWonLead);
  const myPendingLeads = myLeads.filter((l) => isOpenLead(l) && !isNewStage(l));

  // Follow-ups
  const todayStr = new Date().toISOString().split('T')[0];
  const myFollowUps = followUps.filter((f) => f.assignedToId === currentUser.id);
  const todaysFollowUps = myFollowUps.filter((f) => f.scheduledAt.startsWith(todayStr) && f.status !== 'COMPLETED');
  const overdueFollowUps = myFollowUps.filter((f) => f.status === 'OVERDUE');

  // Interactive Priorities State
  const [priorityTasks, setPriorityTasks] = useState([
    { id: 't1', text: 'Follow up with Oliver Vance (ABC Ltd) via WhatsApp — 10:00 AM', done: false, leadId: 'lead-1024' },
    { id: 't2', text: 'Reply to Jessica Reynolds (XYZ Inc) — Urgent Series A timeline', done: false, leadId: 'lead-1025' },
    { id: 't3', text: 'Review AI-generated Growth Accelerator proposal for London portal', done: true, leadId: 'lead-1024' },
    { id: 't4', text: 'Verify HIPAA compliance checklist for Apex Health (Toronto)', done: false, leadId: 'lead-1029' },
  ]);

  const toggleTask = (taskId: string) => {
    setPriorityTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, done: !t.done } : t))
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Welcome, {currentUser.name}</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            You have {todaysFollowUps.length} follow-ups due today and {myNewLeads.length} leads requiring contact
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onNavigate('pipeline')}
            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            My Pipeline
          </button>
          <button
            onClick={() => onNavigate('follow-ups')}
            className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            Follow-Ups ({myFollowUps.length})
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white rounded-xl border border-slate-200/90 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>My Active Leads</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {myActiveLeads.length}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">{myNewLeads.length} new assignments</p>
        </div>

        <div className="p-4 bg-white rounded-xl border border-slate-200/90 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>Today's Follow-ups</span>
            <Clock className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {todaysFollowUps.length}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {overdueFollowUps.length > 0 ? (
              <span className="text-rose-600 font-medium">{overdueFollowUps.length} overdue</span>
            ) : (
              <span>Due today</span>
            )}
          </p>
        </div>

        <div className="p-4 bg-white rounded-xl border border-slate-200/90 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>In Negotiation</span>
            <FileText className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {myPendingLeads.length}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">Proposals pending</p>
        </div>

        <div className="p-4 bg-white rounded-xl border border-slate-200/90 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>Won Deals</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-emerald-700 font-mono tabular-nums">
            {myConfirmedLeads.length}
          </div>
          <p className="text-xs text-emerald-600 mt-0.5 font-medium">Closed deals</p>
        </div>
      </div>

      {/* Priorities Checklist & AI Helper Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Today's Priorities Checklist */}
        <div className="p-5 bg-white rounded-xl border border-slate-200/90 shadow-xs lg:col-span-2 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Today's Priorities</h3>
                <p className="text-xs text-slate-500">Key action items and scheduled reminders</p>
              </div>
              <span className="text-xs font-semibold text-slate-500 font-mono tabular-nums">
                {priorityTasks.filter((t) => t.done).length}/{priorityTasks.length} done
              </span>
            </div>

            <div className="space-y-2">
              {priorityTasks.map((task) => (
                <div
                  key={task.id}
                  className={`p-3 rounded-lg border transition-colors flex items-center justify-between gap-3 text-xs ${
                    task.done
                      ? 'bg-slate-50/50 border-slate-200 text-slate-400 line-through'
                      : 'bg-white border-slate-200 hover:border-slate-300 text-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <button
                      onClick={() => toggleTask(task.id)}
                      className="text-slate-400 hover:text-slate-600 cursor-pointer shrink-0"
                    >
                      {task.done ? (
                        <CheckSquare className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>
                    <span className="truncate font-medium">{task.text}</span>
                  </div>

                  <button
                    onClick={() => onSelectLead(task.leadId)}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 shrink-0 cursor-pointer flex items-center gap-1"
                  >
                    <span>Open Lead</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* AI Insight Card */}
        <div className="p-5 bg-white rounded-xl border border-slate-200/90 shadow-xs flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900">AI Deal Suggestions</h3>
            </div>

            <div className="p-3 bg-slate-50 rounded-lg space-y-1 text-xs">
              <span className="font-semibold text-slate-800">Oliver Vance (ABC Ltd)</span>
              <p className="text-slate-500 leading-relaxed">
                Reviewed proposal PROP-2026-101. Follow up today highlighting delivery milestone commitments for late November.
              </p>
            </div>

            <div className="p-3 bg-slate-50 rounded-lg space-y-1 text-xs">
              <span className="font-semibold text-slate-800">UK Market Etiquette Tip</span>
              <p className="text-slate-500 leading-relaxed">
                Client appreciates polite, structured proposals. Avoid high-pressure sales terms and detail milestones.
              </p>
            </div>
          </div>

          <button
            onClick={() => onSelectLead('lead-1024')}
            className="mt-4 w-full py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>Review Top Priority Lead</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* My Active Leads Table */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Active Deals in Pipeline</h3>
            <p className="text-xs text-slate-500">Opportunities currently assigned to you</p>
          </div>
          <button
            onClick={() => onNavigate('leads')}
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
          >
            View All ({myLeads.length})
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/70 text-slate-500 font-medium border-b border-slate-100">
              <tr>
                <th className="py-2.5 px-4">Deal Ref</th>
                <th className="py-2.5 px-4">Client & Company</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Priority</th>
                <th className="py-2.5 px-4 text-right">Value</th>
                <th className="py-2.5 px-4 text-right">Hit Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {myActiveLeads.slice(0, 5).map((lead) => {
                const client = clients.find((c) => c.id === lead.clientId);

                return (
                  <tr
                    key={lead.id}
                    onClick={() => onSelectLead(lead.id)}
                    className="hover:bg-slate-50/60 transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-4 font-mono font-medium text-slate-600">{lead.leadNumber}</td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{client?.companyName}</p>
                      <p className="text-[11px] text-slate-400">{client?.name}</p>
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge statusId={lead.statusId} />
                    </td>
                    <td className="py-3 px-4">
                      <PriorityBadge priority={lead.priority} />
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums font-bold text-slate-900 text-right">
                      ${lead.expectedValue.toLocaleString()} {lead.currency}
                    </td>
                    <td className="py-3 px-4 text-slate-400 font-mono tabular-nums text-right">
                      {new Date(lead.leadHitAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
