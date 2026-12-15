'use client';

import React, { useState } from 'react';
import { useCRM } from '../../context/CRMContext';
import { Avatar } from '../common/Avatar';
import {
  Users,
  Clock,
  CheckCircle2,
  DollarSign,
  TrendingUp,
  Share2,
  Globe,
  ArrowRight,
  Filter,
} from 'lucide-react';

export const AdminDashboard: React.FC<{
  onSelectLead: (leadId: string) => void;
  onNavigate: (view: string) => void;
}> = ({ onSelectLead, onNavigate }) => {
  const { leads, clients, users, followUps, channelSources, countries, activities, leadStatuses, can } = useCRM();

  const statusById = Object.fromEntries(leadStatuses.map((st) => [st.id, st]));
  const isOpenLead = (l: (typeof leads)[number]) => !statusById[l.statusId]?.isClosed;
  const isWonLead = (l: (typeof leads)[number]) => Boolean(statusById[l.statusId]?.isWon);
  const isLostLead = (l: (typeof leads)[number]) => Boolean(statusById[l.statusId]?.isLost);
  const isNewLeadStage = (l: (typeof leads)[number]) => {
    const st = statusById[l.statusId];
    return Boolean(st && (st.isDefault || st.systemKey === 'NEW' || st.systemKey === 'ASSIGNED'));
  };

  const [breakdownTab, setBreakdownTab] = useState<'source' | 'country' | 'funnel'>('source');

  // Key Metrics
  const totalLeads = leads.length;
  const newLeads = leads.filter(isNewLeadStage).length;
  const activeLeads = leads.filter(isOpenLead).length;
  const confirmedLeads = leads.filter(isWonLead).length;
  const pendingLeads = leads.filter((l) => isOpenLead(l) && !isNewLeadStage(l)).length;
  const rejectedLeads = leads.filter(isLostLead).length;

  const totalPipelineValue = leads
    .filter((l) => !isLostLead(l))
    .reduce((sum, l) => sum + (l.expectedValue || 0), 0);

  const confirmedRevenue = leads
    .filter(isWonLead)
    .reduce((sum, l) => sum + (l.expectedValue || 0), 0);

  const todayStr = new Date().toISOString().split('T')[0];
  const followUpsToday = followUps.filter((f) => f.scheduledAt.startsWith(todayStr)).length;
  const overdueFollowUps = followUps.filter((f) => f.status === 'OVERDUE').length;

  // Breakdown calculations
  const sourceStats = channelSources.map((source) => {
    const count = leads.filter((l) => l.sourceId === source.id).length;
    const value = leads
      .filter((l) => l.sourceId === source.id)
      .reduce((s, l) => s + (l.expectedValue || 0), 0);
    return { ...source, count, value };
  });

  const countryStats = countries.map((country) => {
    const count = leads.filter((l) => {
      const c = clients.find((client) => client.id === l.clientId);
      return c?.countryId === country.id;
    }).length;
    return { ...country, count };
  });

  const salesUsers = users.filter((u) => u.role === 'SALES');
  const performanceData = salesUsers.map((user) => {
    const assigned = leads.filter((l) => l.assignedToId === user.id);
    const active = assigned.filter(isOpenLead).length;
    const confirmed = assigned.filter(isWonLead).length;
    const pending = assigned.filter((l) => isOpenLead(l) && !isNewLeadStage(l)).length;
    const rejected = assigned.filter(isLostLead).length;
    const conversion = assigned.length > 0 ? Math.round((confirmed / assigned.length) * 100) : 0;
    const rev = assigned
      .filter(isWonLead)
      .reduce((s, l) => s + (l.expectedValue || 0), 0);

    return {
      user,
      assignedCount: assigned.length,
      active,
      confirmed,
      pending,
      rejected,
      conversion,
      revenue: rev,
    };
  });

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Executive Dashboard</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time pipeline overview, deal velocity, and team conversion metrics
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onNavigate('pipeline')}
            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            Open Pipeline
          </button>
          <button
            onClick={() => onNavigate('reports')}
            className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            Export Reports
          </button>
        </div>
      </div>

      {/* 4 Core KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Pipeline Value */}
        <div className="p-4 bg-white rounded-xl border border-slate-200/90 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>Pipeline Value</span>
            <DollarSign className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums tracking-tight">
            ${totalPipelineValue.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            <span>{activeLeads} active opportunities</span>
          </div>
        </div>

        {/* Confirmed Won Revenue */}
        <div className="p-4 bg-white rounded-xl border border-slate-200/90 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>Won Revenue</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums tracking-tight">
            ${confirmedRevenue.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-emerald-600 font-medium">
            <span>{confirmedLeads} closed deals</span>
          </div>
        </div>

        {/* Total Inbound Leads */}
        <div className="p-4 bg-white rounded-xl border border-slate-200/90 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>Total Leads</span>
            <Users className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums tracking-tight">
            {totalLeads}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            <span>{newLeads} new inbound this week</span>
          </div>
        </div>

        {/* Follow-ups Today */}
        <div className="p-4 bg-white rounded-xl border border-slate-200/90 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>Follow-ups Today</span>
            <Clock className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums tracking-tight">
            {followUpsToday}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {overdueFollowUps > 0 ? (
              <span className="text-rose-600 font-medium">{overdueFollowUps} overdue</span>
            ) : (
              <span>All scheduled up to date</span>
            )}
          </div>
        </div>
      </div>

      {/* Main Grid: Insights Tab + Performance Table */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2/3): Sales Representative Matrix */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Sales Representative Matrix</h3>
              <p className="text-xs text-slate-500">Assigned deals, conversion rate, and revenue contributions</p>
            </div>
            {can('users:manage') && (
              <button
                onClick={() => onNavigate('settings-users')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
              >
                View Team
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/70 text-slate-500 font-medium border-b border-slate-100">
                <tr>
                  <th className="py-2.5 px-4">Salesperson</th>
                  <th className="py-2.5 px-4 text-center">Deals</th>
                  <th className="py-2.5 px-4 text-center">Active</th>
                  <th className="py-2.5 px-4 text-center">Won</th>
                  <th className="py-2.5 px-4 text-center">Win Rate</th>
                  <th className="py-2.5 px-4 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {performanceData.map((row) => (
                  <tr key={row.user.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={row.user.name} avatarUrl={row.user.avatar} size="sm" />
                        <div>
                          <p className="font-semibold text-slate-900">{row.user.name}</p>
                          <p className="text-[11px] text-slate-400">{row.user.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-center font-mono tabular-nums text-slate-700">
                      {row.assignedCount}
                    </td>
                    <td className="py-3 px-4 text-center font-mono tabular-nums text-slate-700">
                      {row.active}
                    </td>
                    <td className="py-3 px-4 text-center font-mono tabular-nums text-emerald-600 font-semibold">
                      {row.confirmed}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-center gap-2 font-mono tabular-nums">
                        <span className="font-semibold text-slate-900">{row.conversion}%</span>
                        <div className="w-12 h-1 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full"
                            style={{ width: `${Math.min(row.conversion, 100)}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900">
                      ${row.revenue.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Column (1/3): Segmented Pipeline Breakdown Tabs */}
        <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">Distribution</h3>

              {/* Clean Segmented Tab Control */}
              <div className="flex items-center p-0.5 bg-slate-100 rounded-lg text-xs">
                <button
                  onClick={() => setBreakdownTab('source')}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                    breakdownTab === 'source' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  Source
                </button>
                <button
                  onClick={() => setBreakdownTab('country')}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                    breakdownTab === 'country' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  Country
                </button>
                <button
                  onClick={() => setBreakdownTab('funnel')}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                    breakdownTab === 'funnel' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  Status
                </button>
              </div>
            </div>

            {/* Tab Contents */}
            <div className="mt-4 space-y-2.5">
              {breakdownTab === 'source' &&
                sourceStats.slice(0, 5).map((src) => {
                  const pct = totalLeads > 0 ? Math.round((src.count / totalLeads) * 100) : 0;
                  return (
                    <div key={src.id} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-700">{src.name}</span>
                        <span className="font-mono tabular-nums text-slate-900 font-semibold">
                          {src.count} ({pct}%)
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-indigo-600 rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}

              {breakdownTab === 'country' &&
                countryStats
                  .filter((c) => c.count > 0)
                  .slice(0, 5)
                  .map((c) => {
                    const pct = totalLeads > 0 ? Math.round((c.count / totalLeads) * 100) : 0;
                    return (
                      <div key={c.id} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="flex items-center gap-1.5 text-slate-700">
                            <span>{c.flag}</span>
                            <span>{c.name}</span>
                          </span>
                          <span className="font-mono tabular-nums text-slate-900 font-semibold">
                            {c.count} leads
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}

              {breakdownTab === 'funnel' && (
                <div className="space-y-2 text-xs">
                  <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-900 flex justify-between items-center">
                    <span className="font-medium">Confirmed Deals (Won)</span>
                    <span className="font-bold font-mono tabular-nums">{confirmedLeads}</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 text-slate-900 flex justify-between items-center">
                    <span className="font-medium">Active Pipeline</span>
                    <span className="font-bold font-mono tabular-nums">{activeLeads}</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 text-slate-600 flex justify-between items-center">
                    <span className="font-medium">Lost / Rejected</span>
                    <span className="font-bold font-mono tabular-nums">{rejectedLeads}</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 mt-4">
            <button
              onClick={() => onNavigate('reports')}
              className="w-full text-center text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition-colors cursor-pointer"
            >
              View Detailed Analytics →
            </button>
          </div>
        </div>
      </div>

      {/* Recent Activity List */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-slate-900">Recent Deal Activity</h3>
          <span className="text-xs text-slate-400">Latest updates across leads</span>
        </div>

        <div className="divide-y divide-slate-100 text-xs">
          {activities.slice(0, 5).map((act) => {
            const lead = leads.find((l) => l.id === act.leadId);
            const user = users.find((u) => u.id === act.userId);

            return (
              <div
                key={act.id}
                onClick={() => lead && onSelectLead(lead.id)}
                className="py-2.5 flex items-center justify-between hover:bg-slate-50/60 rounded-lg px-2 -mx-2 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar name={user?.name || 'User'} avatarUrl={user?.avatar} size="sm" />
                  <div className="min-w-0">
                    <p className="text-slate-800 font-medium truncate">{act.description}</p>
                    <p className="text-[11px] text-slate-400">
                      {lead?.leadNumber} • {new Date(act.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-2" />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
