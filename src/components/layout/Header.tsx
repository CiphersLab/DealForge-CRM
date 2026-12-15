'use client';

import React, { useState } from 'react';
import { useCRM } from '../../context/CRMContext';
import { Avatar } from '../common/Avatar';
import { ROLE_LABELS } from '@/lib/permissions';
import {
  Menu,
  Search,
  Plus,
  Bell,
  ChevronDown,
  RefreshCw,
  LogOut,
  UserCircle,
} from 'lucide-react';

export const Header: React.FC<{
  onOpenMobileNav: () => void;
  onOpenSearch: () => void;
  onOpenAddLead: () => void;
  onOpenNotifications: () => void;
}> = ({ onOpenMobileNav, onOpenSearch, onOpenAddLead, onOpenNotifications }) => {
  const { currentUser, currentView, unreadNotificationCount, setCurrentView, logout, resetDemoData, can } = useCRM();
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);

  const viewTitles: Record<string, { title: string; category?: string }> = {
    dashboard: {
      title:
        currentUser.role === 'ADMIN'
          ? 'Executive Dashboard'
          : currentUser.role === 'MANAGER'
            ? 'Sales Manager Dashboard'
            : currentUser.role === 'FINANCE'
              ? 'Billing Dashboard'
              : currentUser.role === 'VIEWER'
                ? 'Dashboard Overview'
                : 'Sales Overview',
      category: 'Overview',
    },
    leads: { title: can('leads:view_all') ? 'Leads Directory' : 'My Leads', category: 'Pipeline' },
    'data-transfer': { title: 'Import & Export', category: 'Data' },
    'knowledge-base': { title: 'Knowledge Base', category: 'Help' },
    'knowledge-base-article': { title: 'Tutorial', category: 'Knowledge Base' },
    'lead-detail': { title: 'Lead Workspace', category: 'Leads' },
    pipeline: { title: 'Sales Pipeline', category: 'Pipeline' },
    'follow-ups': { title: 'Follow-ups', category: 'Activities' },
    conversations: { title: 'Conversations', category: 'Inbox' },
    proposals: { title: 'Proposals & Quotes', category: 'Commercial' },
    packages: { title: 'Service Packages', category: 'Catalog' },
    reports: { title: 'Analytics & Reports', category: 'Reporting' },
    'settings-users': { title: 'Team & Roles', category: 'Settings' },
    'settings-services': { title: 'Service Offerings', category: 'Settings' },
    'settings-sources': { title: 'Channels & Sources', category: 'Settings' },
    'settings-statuses': { title: 'Lead Stages', category: 'Settings' },
    'settings-brands': { title: 'Brands & Businesses', category: 'Settings' },
    'settings-developers': { title: 'Developers', category: 'Settings' },
    'settings-countries': { title: 'Country Profiles & Etiquette', category: 'Settings' },
    'settings-ai': { title: 'AI Assistant Configuration', category: 'Settings' },
    'settings-notifications': { title: 'Notifications', category: 'Settings' },
    'settings-audit': { title: 'Audit Trail', category: 'Settings' },
    'settings-general': { title: 'System Settings', category: 'Settings' },
    'settings-invoice': { title: 'Invoice Settings', category: 'Settings' },
    billing: { title: 'Billing Overview', category: 'Billing' },
    'billing-plans': { title: 'Plans & Subscriptions', category: 'Billing' },
    'billing-plan-detail': { title: 'Billing Plan Details', category: 'Billing' },
    'billing-invoices': { title: 'Invoices', category: 'Billing' },
    'billing-invoice-detail': { title: 'Invoice Details', category: 'Billing' },
    profile: { title: 'User Profile', category: 'Account' },
  };

  const currentMeta = viewTitles[currentView] || { title: 'CRM Workspace' };

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between">
      {/* Left: Hamburger & View Breadcrumb */}
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenMobileNav}
          className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg lg:hidden cursor-pointer"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 text-xs sm:text-sm">
          {currentMeta.category && (
            <>
              <span className="text-slate-600 font-medium hidden sm:inline">{currentMeta.category}</span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">/</span>
            </>
          )}
          <span className="font-semibold text-slate-900">{currentMeta.title}</span>
        </div>
      </div>

      {/* Center: Global Search Bar */}
      <div className="hidden md:flex items-center flex-1 max-w-sm mx-6">
        <button
          onClick={onOpenSearch}
          className="w-full flex items-center justify-between px-3.5 py-1.5 text-xs text-slate-500 bg-slate-50 hover:bg-slate-100/80 border border-slate-200 rounded-lg transition-colors cursor-pointer group"
        >
          <div className="flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 transition-colors" />
            <span>Search leads, clients, deals...</span>
          </div>
          <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono text-slate-400 bg-white border border-slate-200 rounded shadow-2xs">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Quick Add Lead */}
        {can('leads:create') && (
          <button
            onClick={onOpenAddLead}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">New Lead</span>
          </button>
        )}

        {/* Notifications Bell */}
        <button
          onClick={onOpenNotifications}
          className="relative p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          title="Notifications"
          aria-label="View notifications"
        >
          <Bell className="w-4 h-4" />
          {unreadNotificationCount > 0 && (
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500" />
          )}
        </button>

        {/* Profile Dropdown */}
        <div className="relative">
          <button
            onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
            className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer border border-transparent hover:border-slate-200/80"
          >
            <Avatar name={currentUser.name} avatarUrl={currentUser.avatar} size="sm" />
            <div className="hidden xl:flex flex-col text-left">
              <span className="text-xs font-semibold text-slate-900 leading-tight">{currentUser.name}</span>
              <span className="text-[10px] text-slate-600 font-medium">
                {ROLE_LABELS[currentUser.role] || currentUser.role}
              </span>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden xl:block" />
          </button>

          {profileDropdownOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setProfileDropdownOpen(false)}
              />
              <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-lg border border-slate-200/90 p-2 z-50 animate-in fade-in duration-100">
                <div className="px-3 py-2 border-b border-slate-100">
                  <p className="text-xs font-bold text-slate-900">{currentUser.name}</p>
                  <p className="text-[11px] text-slate-500 truncate">{currentUser.email}</p>
                  <div className="flex items-center gap-1.5 mt-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    <span className="text-[10px] font-semibold text-slate-600 uppercase tracking-wide">
                      Active: {currentUser.role}
                    </span>
                  </div>
                </div>

                <div className="py-1.5 border-b border-slate-100">
                  <button
                    onClick={() => {
                      setCurrentView('profile');
                      setProfileDropdownOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
                  >
                    <UserCircle className="w-3.5 h-3.5 text-slate-400" />
                    <span>My Profile</span>
                  </button>
                </div>

                <div className="pt-1.5 space-y-0.5">
                  {can('settings:manage') && (
                    <button
                      onClick={() => {
                        setProfileDropdownOpen(false);
                        if (
                          window.confirm(
                            'Reset the shared database to the original demo data? All changes will be lost.'
                          )
                        ) {
                          void resetDemoData();
                        }
                      }}
                      className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
                      <span>Reset Sample Data</span>
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setProfileDropdownOpen(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
