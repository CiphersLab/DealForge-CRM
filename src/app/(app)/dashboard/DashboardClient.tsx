'use client';

import { useRouter } from 'next/navigation';
import { useCRM } from '@/context/CRMContext';
import { AdminDashboard } from '@/components/dashboard/AdminDashboard';
import { SalesDashboard } from '@/components/dashboard/SalesDashboard';
import { BillingOverview } from '@/components/billing/BillingOverview';

export function DashboardClient() {
  const router = useRouter();
  const { currentUser, setCurrentView } = useCRM();
  const handleSelectLead = (leadId: string) => router.push(`/leads/${leadId}`);

  if (currentUser.role === 'FINANCE') {
    return <BillingOverview />;
  }

  if (currentUser.role === 'SALES') {
    return <SalesDashboard onSelectLead={handleSelectLead} onNavigate={setCurrentView} />;
  }

  // ADMIN, MANAGER and VIEWER share the management dashboard (actions remain permission-gated server-side).
  return <AdminDashboard onSelectLead={handleSelectLead} onNavigate={setCurrentView} />;
}
