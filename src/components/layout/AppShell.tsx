'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CRMProvider, useCRM } from '@/context/CRMContext';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { GlobalSearchModal } from '@/components/layout/GlobalSearchModal';
import { NotificationDrawer } from '@/components/layout/NotificationDrawer';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { AddLeadModal } from '@/components/leads/AddLeadModal';
import { FeatureHelpBar } from '@/components/knowledge/FeatureHelpBar';
import type { User } from '@/types/crm';

export function AppShell({ initialUser, children }: { initialUser: User; children: React.ReactNode }) {
  return (
    <CRMProvider initialUser={initialUser}>
      <AppShellInner>{children}</AppShellInner>
    </CRMProvider>
  );
}

function AppShellInner({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const {
    setActiveLeadId,
    addLeadModalOpen,
    setAddLeadModalOpen,
    apiError,
    clearApiError,
  } = useCRM();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [notificationDrawerOpen, setNotificationDrawerOpen] = useState(false);

  // Keyboard shortcut listener for Cmd+K / Ctrl+K
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setSearchModalOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSelectLead = (leadId: string) => {
    setActiveLeadId(leadId);
    setSearchModalOpen(false);
    setNotificationDrawerOpen(false);
    router.push(`/leads/${leadId}`);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex font-sans antialiased">
      {apiError && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-[100] max-w-lg w-[calc(100%-2rem)]">
          <div className="flex items-start gap-3 bg-rose-600 text-white text-xs font-medium rounded-xl shadow-lg px-4 py-3">
            <span className="flex-1 leading-relaxed">{apiError}</span>
            <button
              type="button"
              onClick={clearApiError}
              className="text-white/80 hover:text-white font-bold cursor-pointer"
              aria-label="Dismiss error"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* 1. Sidebar Navigation */}
      <Sidebar
        collapsed={sidebarCollapsed}
        setCollapsed={setSidebarCollapsed}
        mobileOpen={mobileNavOpen}
        setMobileOpen={setMobileNavOpen}
      />

      {/* 2. Main Workspace Layout */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ease-out ${
          sidebarCollapsed ? 'lg:ml-16' : 'lg:ml-60'
        }`}
      >
        {/* Header Bar */}
        <Header
          onOpenMobileNav={() => setMobileNavOpen(true)}
          onOpenSearch={() => setSearchModalOpen(true)}
          onOpenAddLead={() => setAddLeadModalOpen(true)}
          onOpenNotifications={() => setNotificationDrawerOpen(true)}
        />

        {/* Dynamic Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto animate-in fade-in duration-150">
          <Breadcrumbs />
          <FeatureHelpBar />
          {children}
        </main>
      </div>

      {/* Global Search Modal (Cmd+K) */}
      <GlobalSearchModal
        isOpen={searchModalOpen}
        onClose={() => setSearchModalOpen(false)}
        onSelectLead={handleSelectLead}
      />

      {/* Slide-out Notifications Drawer */}
      <NotificationDrawer
        isOpen={notificationDrawerOpen}
        onClose={() => setNotificationDrawerOpen(false)}
        onSelectLead={handleSelectLead}
      />

      {/* Add Lead Quick Modal */}
      <AddLeadModal
        isOpen={addLeadModalOpen}
        onClose={() => setAddLeadModalOpen(false)}
        onLeadCreated={handleSelectLead}
      />
    </div>
  );
}
