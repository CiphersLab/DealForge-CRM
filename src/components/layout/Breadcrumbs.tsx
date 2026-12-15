'use client';

import React from 'react';
import { useCRM } from '../../context/CRMContext';
import { Home, ChevronRight } from 'lucide-react';

interface BreadcrumbItem {
  label: string;
  view?: string;
  onClick?: () => void;
  active?: boolean;
}

export const Breadcrumbs: React.FC<{
  className?: string;
}> = ({ className = '' }) => {
  const { currentView, setCurrentView, activeLeadId, leads, clients } = useCRM();

  const getBreadcrumbItems = (): BreadcrumbItem[] => {
    const items: BreadcrumbItem[] = [
      {
        label: 'Home',
        view: 'dashboard',
        onClick: () => setCurrentView('dashboard'),
      },
    ];

    switch (currentView) {
      case 'dashboard':
        items.push({
          label: 'Overview',
          active: true,
        });
        break;

      case 'knowledge-base':
        items.push({ label: 'Help', active: false });
        items.push({ label: 'Knowledge Base', active: true });
        break;

      case 'knowledge-base-article':
        items.push({ label: 'Knowledge Base', view: 'knowledge-base', onClick: () => setCurrentView('knowledge-base') });
        items.push({ label: 'Tutorial', active: true });
        break;

      case 'data-transfer':
        items.push({ label: 'Data', view: 'dashboard', onClick: () => setCurrentView('dashboard') });
        items.push({ label: 'Import & Export', active: true });
        break;

      case 'pipeline':
        items.push({
          label: 'Pipeline',
          active: true,
        });
        break;

      case 'leads':
        items.push({
          label: 'Leads Directory',
          active: true,
        });
        break;

      case 'lead-detail': {
        const lead = leads.find((l) => l.id === activeLeadId);
        const client = clients.find((c) => c.id === lead?.clientId);

        items.push({
          label: 'Leads Directory',
          view: 'leads',
          onClick: () => setCurrentView('leads'),
        });

        items.push({
          label: client ? `${client.companyName} (${lead?.leadNumber || 'Lead'})` : 'Lead Workspace',
          active: true,
        });
        break;
      }

      case 'follow-ups':
        items.push({
          label: 'Activities',
          view: 'dashboard',
          onClick: () => setCurrentView('dashboard'),
        });
        items.push({
          label: 'Follow-ups',
          active: true,
        });
        break;

      case 'conversations':
        items.push({
          label: 'Inbox',
          view: 'dashboard',
          onClick: () => setCurrentView('dashboard'),
        });
        items.push({
          label: 'Conversations',
          active: true,
        });
        break;

      case 'proposals':
        items.push({
          label: 'Commercial',
          view: 'dashboard',
          onClick: () => setCurrentView('dashboard'),
        });
        items.push({
          label: 'Proposals & Quotes',
          active: true,
        });
        break;

      case 'packages':
        items.push({
          label: 'Catalog',
          view: 'dashboard',
          onClick: () => setCurrentView('dashboard'),
        });
        items.push({
          label: 'Service Packages',
          active: true,
        });
        break;

      case 'reports':
        items.push({
          label: 'Intelligence',
          view: 'dashboard',
          onClick: () => setCurrentView('dashboard'),
        });
        items.push({
          label: 'Analytics & Reports',
          active: true,
        });
        break;

      case 'settings-users':
        items.push({
          label: 'Settings',
          view: 'settings-general',
          onClick: () => setCurrentView('settings-general'),
        });
        items.push({
          label: 'Team & Roles',
          active: true,
        });
        break;

      case 'settings-services':
        items.push({
          label: 'Settings',
          view: 'settings-general',
          onClick: () => setCurrentView('settings-general'),
        });
        items.push({
          label: 'Service Offerings',
          active: true,
        });
        break;

      case 'settings-sources':
        items.push({
          label: 'Settings',
          view: 'settings-general',
          onClick: () => setCurrentView('settings-general'),
        });
        items.push({
          label: 'Channels & Sources',
          active: true,
        });
        break;

      case 'settings-countries':
        items.push({
          label: 'Settings',
          view: 'settings-general',
          onClick: () => setCurrentView('settings-general'),
        });
        items.push({
          label: 'Country Profiles & Etiquette',
          active: true,
        });
        break;

      case 'settings-ai':
        items.push({
          label: 'Settings',
          view: 'settings-general',
          onClick: () => setCurrentView('settings-general'),
        });
        items.push({
          label: 'AI Assistant Configuration',
          active: true,
        });
        break;

      case 'settings-audit':
        items.push({
          label: 'Settings',
          view: 'settings-general',
          onClick: () => setCurrentView('settings-general'),
        });
        items.push({
          label: 'Audit Trail',
          active: true,
        });
        break;

      case 'settings-general':
        items.push({
          label: 'Settings',
          active: true,
        });
        break;

      case 'settings-statuses':
        items.push({ label: 'Settings', view: 'settings-general', onClick: () => setCurrentView('settings-general') });
        items.push({ label: 'Lead Stages', active: true });
        break;

      case 'settings-brands':
        items.push({ label: 'Settings', view: 'settings-general', onClick: () => setCurrentView('settings-general') });
        items.push({ label: 'Brands & Businesses', active: true });
        break;

      case 'settings-developers':
        items.push({ label: 'Settings', view: 'settings-general', onClick: () => setCurrentView('settings-general') });
        items.push({ label: 'Developers', active: true });
        break;

      case 'settings-invoice':
        items.push({ label: 'Settings', view: 'settings-general', onClick: () => setCurrentView('settings-general') });
        items.push({ label: 'Invoice Settings', active: true });
        break;

      case 'billing':
        items.push({ label: 'Billing', active: true });
        break;

      case 'billing-plans':
        items.push({ label: 'Billing', view: 'billing', onClick: () => setCurrentView('billing') });
        items.push({ label: 'Plans & Subscriptions', active: true });
        break;

      case 'billing-plan-detail':
        items.push({ label: 'Billing', view: 'billing', onClick: () => setCurrentView('billing') });
        items.push({ label: 'Plans & Subscriptions', view: 'billing-plans', onClick: () => setCurrentView('billing-plans') });
        items.push({ label: 'Plan Details', active: true });
        break;

      case 'billing-invoices':
        items.push({ label: 'Billing', view: 'billing', onClick: () => setCurrentView('billing') });
        items.push({ label: 'Invoices', active: true });
        break;

      case 'billing-invoice-detail':
        items.push({ label: 'Billing', view: 'billing', onClick: () => setCurrentView('billing') });
        items.push({ label: 'Invoices', view: 'billing-invoices', onClick: () => setCurrentView('billing-invoices') });
        items.push({ label: 'Invoice Details', active: true });
        break;

      case 'profile':
        items.push({
          label: 'Account',
          active: true,
        });
        break;

      default:
        items.push({
          label: 'Workspace',
          active: true,
        });
    }

    return items;
  };

  const items = getBreadcrumbItems();

  return (
    <nav
      aria-label="Breadcrumb"
      className={`flex items-center text-xs py-2 px-1 mb-4 ${className}`}
    >
      <ol className="flex items-center flex-wrap gap-1.5 text-slate-500">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          const isFirst = index === 0;

          return (
            <li key={index} className="flex items-center gap-1.5">
              {index > 0 && (
                <ChevronRight
                  className="w-3.5 h-3.5 text-slate-300 shrink-0"
                  aria-hidden="true"
                />
              )}

              {isLast || !item.onClick ? (
                <span
                  className="font-semibold text-slate-900 truncate max-w-xs sm:max-w-md"
                  aria-current={isLast ? 'page' : undefined}
                >
                  {isFirst && <Home className="w-3.5 h-3.5 inline mr-1 text-slate-400" />}
                  {item.label}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={item.onClick}
                  className="hover:text-slate-900 transition-colors cursor-pointer flex items-center font-medium hover:underline underline-offset-2"
                >
                  {isFirst && <Home className="w-3.5 h-3.5 mr-1 text-slate-400" />}
                  <span>{item.label}</span>
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};
