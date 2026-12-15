'use client';

import React from 'react';
import { useCRM } from '../../context/CRMContext';
import { Avatar } from '../common/Avatar';
import { ROLE_LABELS } from '@/lib/permissions';
import {
  LayoutDashboard,
  Users,
  KanbanSquare,
  Clock,
  MessageSquare,
  FileText,
  PackageCheck,
  BarChart3,
  UserCheck,
  Briefcase,
  Share2,
  Globe2,
  Cpu,
  History,
  Settings,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  UserCircle,
  CreditCard,
  Receipt,
  Repeat,
  Building2,
  Code2,
  ArrowUpDown,
  BookOpen,
} from 'lucide-react';

interface NavSection {
  title: string;
  items: {
    id: string;
    label: string;
    icon: any;
    count?: number;
  }[];
}

export const Sidebar: React.FC<{
  collapsed: boolean;
  setCollapsed: (v: boolean) => void;
  mobileOpen: boolean;
  setMobileOpen: (v: boolean) => void;
}> = ({ collapsed, setCollapsed, mobileOpen, setMobileOpen }) => {
  const { currentUser, currentView, setCurrentView, followUps, leads, leadStatuses, invoices, can } = useCRM();
  const viewAllLeads = can('leads:view_all');

  const todayStr = new Date().toISOString().split('T')[0];
  const pendingFollowUps = followUps.filter(
    (f) =>
      (viewAllLeads ? true : f.assignedToId === currentUser.id) &&
      f.status !== 'COMPLETED' &&
      (f.scheduledAt.startsWith(todayStr) || f.status === 'OVERDUE')
  ).length;

  const newStageIds = leadStatuses
    .filter((st) => st.active && (st.isDefault || st.systemKey === 'NEW' || st.systemKey === 'ASSIGNED'))
    .map((st) => st.id);
  const newLeadsCount = leads.filter(
    (l) =>
      (viewAllLeads ? true : l.assignedToId === currentUser.id) &&
      newStageIds.includes(l.statusId)
  ).length;

  const overdueInvoicesCount = invoices.filter(
    (inv) =>
      inv.status === 'OVERDUE' ||
      ((inv.status === 'SENT' || inv.status === 'PARTIALLY_PAID') &&
        new Date(inv.dueDate) < new Date(todayStr))
  ).length;

  const sections: NavSection[] = [];

  sections.push({
    title: 'Workspace',
    items: [
      { id: 'dashboard', label: can('leads:view_all') || currentUser.role === 'ADMIN' ? 'Dashboard' : 'Overview', icon: LayoutDashboard },
      ...(can('leads:view')
        ? [
            { id: 'pipeline', label: viewAllLeads ? 'Pipeline' : 'My Pipeline', icon: KanbanSquare },
            {
              id: 'leads',
              label: viewAllLeads ? 'Leads Directory' : 'My Leads',
              icon: Users,
              count: can('followups:view') || can('leads:view_all') ? newLeadsCount : undefined,
            },
            { id: 'data-transfer', label: 'Import / Export', icon: ArrowUpDown },
            { id: 'knowledge-base', label: 'Knowledge Base', icon: BookOpen },
          ]
        : []),
      ...(can('followups:view')
        ? [{ id: 'follow-ups', label: 'Follow-ups', icon: Clock, count: pendingFollowUps }]
        : []),
      ...(can('messages:view')
        ? [{ id: 'conversations', label: 'Inbox', icon: MessageSquare }]
        : []),
    ].filter((item) => item.id),
  });

  const salesItems = [
    ...(can('proposals:view') ? [{ id: 'proposals', label: 'Proposals', icon: FileText }] : []),
    ...(can('packages:view') ? [{ id: 'packages', label: 'Packages', icon: PackageCheck }] : []),
    ...(can('reports:view') ? [{ id: 'reports', label: 'Analytics', icon: BarChart3 }] : []),
  ];
  if (salesItems.length) sections.push({ title: 'Sales & Catalog', items: salesItems });

  const billingItems = [
    ...(can('billing:view') || can('invoices:view')
      ? [{ id: 'billing', label: 'Billing Overview', icon: CreditCard }]
      : []),
    ...(can('invoices:view')
      ? [{ id: 'billing-invoices', label: 'Invoices', icon: Receipt, count: overdueInvoicesCount || undefined }]
      : []),
    ...(can('billing:view') ? [{ id: 'billing-plans', label: 'Plans & Subscriptions', icon: Repeat }] : []),
  ];
  if (billingItems.length) sections.push({ title: 'Billing', items: billingItems });

  const configItems = [
    ...(can('users:manage') ? [{ id: 'settings-users', label: 'Team & Roles', icon: UserCheck }] : []),
    ...(can('settings:manage')
      ? [
          { id: 'settings-services', label: 'Services', icon: Briefcase },
          { id: 'settings-sources', label: 'Channels & Sources', icon: Share2 },
          { id: 'settings-statuses', label: 'Lead Stages', icon: Settings },
          { id: 'settings-brands', label: 'Brands', icon: Building2 },
          { id: 'settings-developers', label: 'Developers', icon: Code2 },
          { id: 'settings-countries', label: 'Countries & Tone', icon: Globe2 },
          { id: 'settings-ai', label: 'AI Assistant', icon: Cpu },
        ]
      : []),
    ...(can('invoice-settings:manage') ? [{ id: 'settings-invoice', label: 'Invoice Settings', icon: Settings }] : []),
    ...(can('settings:manage') ? [{ id: 'settings-general', label: 'System Settings', icon: Settings }] : []),
    ...(can('audit:view') ? [{ id: 'settings-audit', label: 'Audit Trail', icon: History }] : []),
  ];
  if (configItems.length) sections.push({ title: 'Configuration', items: configItems });

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 left-0 z-40 h-screen transition-all duration-200 ease-out bg-slate-900 text-slate-300 flex flex-col border-r border-slate-800 ${
          collapsed ? 'w-16' : 'w-60'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand Header */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-800/80 shrink-0">
          <button
            onClick={() => setCurrentView('dashboard')}
            className="flex items-center gap-2.5 overflow-hidden text-left cursor-pointer focus:outline-hidden"
          >
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white shrink-0 shadow-xs">
              <ShieldCheck className="w-5 h-5" />
            </div>
            {!collapsed && (
              <span className="font-bold text-sm tracking-tight text-white">
                Nexus<span className="text-indigo-400">CRM</span>
              </span>
            )}
          </button>

          <button
            onClick={() => setCollapsed(!collapsed)}
            className="hidden lg:flex p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer transition-colors"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Navigation Sections */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
          {sections.map((section, sIdx) => (
            <div key={sIdx} className="space-y-1">
              {!collapsed && (
                <div className="px-3 pb-1">
                  <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    {section.title}
                  </span>
                </div>
              )}
              {collapsed && sIdx > 0 && <div className="my-2 border-t border-slate-800" />}

              {section.items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  currentView === item.id ||
                  (item.id === 'leads' && currentView === 'lead-detail') ||
                  (item.id === 'billing-plans' && currentView === 'billing-plan-detail') ||
                  (item.id === 'billing-invoices' && currentView === 'billing-invoice-detail') ||
                  (item.id === 'knowledge-base' && currentView === 'knowledge-base-article');

                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setCurrentView(item.id);
                      setMobileOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer group relative ${
                      isActive
                        ? 'bg-indigo-600 text-white font-semibold shadow-xs'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                    }`}
                    title={collapsed ? item.label : undefined}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-slate-200'}`} />

                    {!collapsed && <span className="truncate flex-1 text-left">{item.label}</span>}

                    {item.count && item.count > 0 && !collapsed ? (
                      <span className="bg-slate-800 text-indigo-300 border border-slate-700 text-[10px] font-mono tabular-nums font-semibold px-1.5 py-0.2 rounded-full">
                        {item.count}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* User Card at Bottom */}
        <div className="p-3 border-t border-slate-800/80 shrink-0">
          <div
            onClick={() => setCurrentView('profile')}
            className="flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-slate-800/60 transition-colors cursor-pointer"
          >
            <Avatar name={currentUser.name} avatarUrl={currentUser.avatar} size="sm" />
            {!collapsed && (
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-white truncate">{currentUser.name}</p>
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  <span className="text-[10px] text-slate-400 truncate">{ROLE_LABELS[currentUser.role]}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
};
