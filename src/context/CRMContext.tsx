'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  ReactNode,
} from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { signOut } from 'next-auth/react';
import type {
  AISettings,
  AuditLog,
  BillingPlan,
  Brand,
  ChannelSource,
  Client,
  Conversation,
  Country,
  Developer,
  EmailLog,
  FollowUp,
  Invoice,
  InvoiceSettings,
  Lead,
  LeadActivity,
  LeadStatus,
  Meeting,
  Message,
  Milestone,
  Notification,
  Package,
  Payment,
  PaymentMethod,
  Proposal,
  ProposalStatus,
  ServiceType,
  User,
} from '@/types/crm';
import { withBasePath } from '@/lib/base-path';
import { hasPermission, type Permission } from '@/lib/permissions';
import type { CrmSnapshot } from '@/server/snapshot';

interface CRMContextType {
  // Auth
  currentUser: User;
  users: User[];
  logout: () => void;
  isAuthenticated: boolean;

  // Master Data
  countries: Country[];
  services: ServiceType[];
  brands: Brand[];
  developers: Developer[];
  channelSources: ChannelSource[];
  leadStatuses: LeadStatus[];
  clients: Client[];
  leads: Lead[];
  conversations: Conversation[];
  messages: Message[];
  followUps: FollowUp[];
  meetings: Meeting[];
  packages: Package[];
  proposals: Proposal[];
  activities: LeadActivity[];
  notifications: Notification[];
  auditLogs: AuditLog[];
  aiSettings: AISettings;
  billingPlans: BillingPlan[];
  milestones: Milestone[];
  invoices: Invoice[];
  payments: Payment[];
  emailLogs: EmailLog[];
  invoiceSettings: InvoiceSettings;

  // Permissions
  can: (permission: Permission) => boolean;

  // Billing, invoices & payments
  createBillingPlan: (data: Record<string, unknown>) => Promise<BillingPlan | null>;
  updateBillingPlanStatus: (planId: string, action: string) => Promise<void>;
  updateMilestoneStatus: (milestoneId: string, action: string) => Promise<void>;
  createInvoice: (data: Record<string, unknown>) => Promise<Invoice | null>;
  updateInvoiceDraft: (invoiceId: string, data: Record<string, unknown>) => Promise<void>;
  sendInvoice: (
    invoiceId: string,
    opts?: { manual?: boolean }
  ) => Promise<{ invoice: Invoice; email: { status: string; error?: string; skipped?: boolean } } | null>;
  voidInvoice: (invoiceId: string, reason?: string) => Promise<void>;
  recordPayment: (
    invoiceId: string,
    data: { amount: number; paidAt?: string; method?: PaymentMethod; reference?: string; notes?: string }
  ) => Promise<void>;
  updateInvoiceSettings: (settings: Partial<InvoiceSettings>) => Promise<void>;
  runBillingSweep: () => Promise<Record<string, number> | null>;

  // Lead CRUD
  createLead: (leadData: Partial<Lead>, clientData: Partial<Client>) => Promise<Lead | null>;
  updateLead: (leadId: string, updates: Partial<Lead>) => Promise<void>;
  reassignLead: (leadId: string, newSalesUserId: string, reason: string) => Promise<void>;
  changeLeadStatus: (leadId: string, newStatusId: string, notes?: string) => Promise<void>;
  archiveLead: (leadId: string) => Promise<void>;
  deleteLead: (leadId: string) => Promise<void>;
  bulkAssignLeads: (leadIds: string[], newSalesUserId: string, reason: string) => Promise<void>;
  bulkUpdateLeadStatus: (leadIds: string[], newStatusId: string) => Promise<void>;

  // Client CRUD
  updateClient: (clientId: string, updates: Partial<Client>) => Promise<void>;

  // Conversation & Messages
  sendMessage: (
    leadId: string,
    messageText: string,
    channel: string,
    senderType: 'CLIENT' | 'SALES' | 'AI',
    aiGenerated?: boolean,
    suggestedTone?: string
  ) => Promise<Message | null>;

  // Follow-ups
  createFollowUp: (followUp: Partial<FollowUp>) => Promise<FollowUp | null>;
  completeFollowUp: (followUpId: string, notes?: string) => Promise<void>;
  rescheduleFollowUp: (followUpId: string, newDate: string, newTime: string) => Promise<void>;

  // Meetings & Transcripts
  saveMeeting: (meeting: Meeting) => Promise<void>;

  // Packages & Proposals
  createPackage: (pkg: Partial<Package>) => Promise<void>;
  updatePackage: (pkgId: string, updates: Partial<Package>) => Promise<void>;
  deletePackage: (pkgId: string) => Promise<void>;
  createProposal: (proposalData: Partial<Proposal>) => Promise<Proposal | null>;
  updateProposalStatus: (proposalId: string, status: ProposalStatus) => Promise<void>;

  // Settings & Configuration CRUD
  saveUser: (user: Partial<User>) => Promise<void>;
  updateUserStatus: (userId: string, status: 'ACTIVE' | 'INACTIVE') => Promise<void>;
  saveService: (service: Partial<ServiceType>) => Promise<void>;
  saveChannelSource: (source: Partial<ChannelSource>) => Promise<void>;
  deleteChannelSource: (id: string) => Promise<void>;
  saveLeadStatus: (status: Partial<LeadStatus>) => Promise<void>;
  deleteLeadStatus: (id: string) => Promise<void>;
  saveBrand: (brand: Partial<Brand>) => Promise<void>;
  deleteBrand: (id: string) => Promise<void>;
  saveDeveloper: (developer: Partial<Developer>) => Promise<void>;
  deleteDeveloper: (id: string) => Promise<void>;
  saveCountry: (country: Partial<Country>) => Promise<void>;
  updateAISettings: (settings: Partial<AISettings>) => Promise<void>;

  // Notifications
  unreadNotificationCount: number;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;

  // Modals & Navigation Helpers
  activeLeadId: string | null;
  setActiveLeadId: (id: string | null) => void;
  currentView: string;
  setCurrentView: (view: string) => void;
  addLeadModalOpen: boolean;
  setAddLeadModalOpen: (open: boolean) => void;

  // Errors / Reset
  apiError: string | null;
  clearApiError: () => void;
  refresh: () => Promise<void>;
  resetDemoData: () => Promise<void>;
}

const CRMContext = createContext<CRMContextType | undefined>(undefined);

const EMPTY_SNAPSHOT: CrmSnapshot = {
  users: [],
  countries: [],
  services: [],
  brands: [],
  developers: [],
  channelSources: [],
  leadStatuses: [],
  clients: [],
  leads: [],
  conversations: [],
  messages: [],
  followUps: [],
  meetings: [],
  packages: [],
  proposals: [],
  activities: [],
  notifications: [],
  auditLogs: [],
  aiSettings: {
    provider: 'gemini',
    model: 'gemini-3.8-flash',
    temperature: 0.7,
    maxTokens: 2048,
    enableReplies: true,
    enableSummaries: true,
    enableTranscription: true,
    enableProposals: true,
    enableFollowUps: true,
    hasApiKey: false,
  },
  billingPlans: [],
  milestones: [],
  invoices: [],
  payments: [],
  emailLogs: [],
  invoiceSettings: {
    id: 'default',
    companyName: 'Nexus Digital Solutions',
    companyAddress: 'London • New York • Singapore • Dubai',
    companyEmail: 'billing@nexuscrm.io',
    companyPhone: '',
    taxId: '',
    bankDetails: '',
    defaultCurrency: 'USD',
    defaultTaxRate: 0,
    defaultTerms: 'Payment due within 15 days of invoice date.',
    defaultDueDays: 15,
    invoicePrefix: 'INV',
    footerNote: 'Thank you for your business.',
    reminderDaysBefore: [7, 3, 1],
    reminderDaysAfter: [1, 7, 14],
  },
};

const VIEW_PATHS: Record<string, string> = {
  dashboard: '/dashboard',
  leads: '/leads',
  'data-transfer': '/data',
  'knowledge-base': '/knowledge-base',
  'knowledge-base-article': '/knowledge-base',
  pipeline: '/pipeline',
  'follow-ups': '/follow-ups',
  conversations: '/conversations',
  proposals: '/proposals',
  packages: '/packages',
  reports: '/reports',
  'settings-users': '/settings/users',
  'settings-services': '/settings/services',
  'settings-sources': '/settings/sources',
  'settings-statuses': '/settings/statuses',
  'settings-countries': '/settings/countries',
  'settings-ai': '/settings/ai',
  'settings-notifications': '/settings/notifications',
  'settings-audit': '/settings/audit',
  'settings-general': '/settings/general',
  'settings-brands': '/settings/brands',
  'settings-developers': '/settings/developers',
  'settings-invoice': '/settings/invoice',
  billing: '/billing',
  'billing-plans': '/billing/plans',
  'billing-invoices': '/billing/invoices',
  'billing-plan-detail': '/billing/plans',
  'billing-invoice-detail': '/billing/invoices',
  profile: '/profile',
};

function viewFromPath(pathname: string): string {
  if (pathname.startsWith('/knowledge-base/')) return 'knowledge-base-article';
  if (pathname.startsWith('/knowledge-base')) return 'knowledge-base';
  if (pathname.startsWith('/data')) return 'data-transfer';
  if (pathname === '/leads' || pathname === '/leads/') return 'leads';
  if (pathname.startsWith('/leads/')) return 'lead-detail';
  if (pathname.startsWith('/billing/plans/')) return 'billing-plan-detail';
  if (pathname.startsWith('/billing/plans')) return 'billing-plans';
  if (pathname.startsWith('/billing/invoices/')) return 'billing-invoice-detail';
  if (pathname.startsWith('/billing/invoices')) return 'billing-invoices';
  if (pathname.startsWith('/billing')) return 'billing';
  if (pathname.startsWith('/pipeline')) return 'pipeline';
  if (pathname.startsWith('/follow-ups')) return 'follow-ups';
  if (pathname.startsWith('/conversations')) return 'conversations';
  if (pathname.startsWith('/proposals')) return 'proposals';
  if (pathname.startsWith('/packages')) return 'packages';
  if (pathname.startsWith('/reports')) return 'reports';
  if (pathname.startsWith('/profile')) return 'profile';
  if (pathname.startsWith('/settings/')) {
    const segment = pathname.split('/')[2] || 'general';
    return `settings-${segment}`;
  }
  if (pathname.startsWith('/settings')) return 'settings-general';
  return 'dashboard';
}

function pathFromView(view: string, activeLeadId: string | null): string {
  if (view === 'lead-detail') return activeLeadId ? `/leads/${activeLeadId}` : '/leads';
  return VIEW_PATHS[view] || '/dashboard';
}

class RequestError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { ...(init.headers as Record<string, string> | undefined) };
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(withBasePath(path), { ...init, headers, cache: 'no-store' });
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    const message =
      data && typeof data === 'object' && 'error' in data && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed (${res.status})`;
    throw new RequestError(res.status, message);
  }
  return data as T;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

export const CRMProvider: React.FC<{ children: ReactNode; initialUser: User }> = ({
  children,
  initialUser,
}) => {
  const router = useRouter();
  const pathname = usePathname() || '/dashboard';

  const [snapshot, setSnapshot] = useState<CrmSnapshot>(EMPTY_SNAPSHOT);
  const [currentUser, setCurrentUser] = useState<User>(initialUser);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [activeLeadId, setActiveLeadId] = useState<string | null>(null);
  const [addLeadModalOpen, setAddLeadModalOpen] = useState(false);

  const applySnapshot = useCallback(
    (data: CrmSnapshot) => {
      setSnapshot(data);
      setCurrentUser((prev) => data.users.find((u) => u.id === initialUser.id) || prev);
    },
    [initialUser.id]
  );

  // Initial load from the server (session is already validated by the app layout).
  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const data = await apiRequest<CrmSnapshot>('/api/bootstrap');
        if (!active) return;
        applySnapshot(data);
        setLoadError(null);
      } catch (error) {
        if (!active) return;
        if (error instanceof RequestError && error.status === 401) {
          window.location.assign(withBasePath('/login'));
          return;
        }
        setLoadError(errorMessage(error));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [applySnapshot]);

  const refresh = useCallback(async () => {
    try {
      const data = await apiRequest<CrmSnapshot>('/api/bootstrap');
      applySnapshot(data);
    } catch (error) {
      if (error instanceof RequestError && error.status === 401) {
        router.replace('/login');
        router.refresh();
        return;
      }
      setApiError(errorMessage(error));
    }
  }, [applySnapshot, router]);

  async function mutate<T>(path: string, method: string, body?: unknown): Promise<T | null> {
    try {
      const data = await apiRequest<T>(path, {
        method,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      await refresh();
      return data;
    } catch (error) {
      if (error instanceof RequestError && error.status === 401) {
        router.replace('/login');
        router.refresh();
        return null;
      }
      setApiError(errorMessage(error));
      return null;
    }
  }

  // Keep the active lead id in sync with /leads/[id].
  useEffect(() => {
    const match = pathname.match(/^\/leads\/([^/]+)/);
    setActiveLeadId(match ? decodeURIComponent(match[1]) : null);
  }, [pathname]);

  const currentView = useMemo(() => viewFromPath(pathname), [pathname]);

  const setCurrentView = useCallback(
    (view: string) => {
      router.push(pathFromView(view, activeLeadId));
    },
    [router, activeLeadId]
  );

  const logout = useCallback(() => {
    void (async () => {
      try {
        await signOut({ redirect: false });
      } finally {
        router.replace('/login');
        router.refresh();
      }
    })();
  }, [router]);

  // ---- Mutations (all persist through the authenticated API and then refresh) ----

  const createLead = (leadData: Partial<Lead>, clientData: Partial<Client>) =>
    mutate<Lead>('/api/leads', 'POST', { leadData, clientData });

  const updateLead = async (leadId: string, updates: Partial<Lead>) => {
    await mutate(`/api/leads/${leadId}`, 'PATCH', updates);
  };

  const reassignLead = async (leadId: string, newSalesUserId: string, reason: string) => {
    await mutate(`/api/leads/${leadId}/assign`, 'POST', { assignedToId: newSalesUserId, reason });
  };

  const changeLeadStatus = async (leadId: string, newStatusId: string, notes?: string) => {
    await mutate(`/api/leads/${leadId}/status`, 'POST', { statusId: newStatusId, notes });
  };

  const archiveLead = async (leadId: string) => {
    await mutate(`/api/leads/${leadId}/archive`, 'POST');
  };

  const deleteLead = async (leadId: string) => {
    await mutate(`/api/leads/${leadId}`, 'DELETE');
  };

  const bulkAssignLeads = async (leadIds: string[], newSalesUserId: string, reason: string) => {
    await mutate('/api/leads/bulk-assign', 'POST', {
      leadIds,
      assignedToId: newSalesUserId,
      reason,
    });
  };

  const bulkUpdateLeadStatus = async (leadIds: string[], newStatusId: string) => {
    await mutate('/api/leads/bulk-status', 'POST', { leadIds, statusId: newStatusId });
  };

  const updateClient = async (clientId: string, updates: Partial<Client>) => {
    await mutate(`/api/clients/${clientId}`, 'PATCH', updates);
  };

  const sendMessage = (
    leadId: string,
    messageText: string,
    channel: string,
    senderType: 'CLIENT' | 'SALES' | 'AI',
    aiGenerated: boolean = false,
    suggestedTone?: string
  ) =>
    mutate<Message>(`/api/leads/${leadId}/messages`, 'POST', {
      messageText,
      channel,
      senderType,
      aiGenerated,
      suggestedTone,
    });

  const createFollowUp = (followUp: Partial<FollowUp>) =>
    mutate<FollowUp>('/api/follow-ups', 'POST', followUp);

  const completeFollowUp = async (followUpId: string, notes?: string) => {
    await mutate(`/api/follow-ups/${followUpId}`, 'PATCH', { action: 'complete', notes });
  };

  const rescheduleFollowUp = async (followUpId: string, newDate: string, newTime: string) => {
    await mutate(`/api/follow-ups/${followUpId}`, 'PATCH', {
      action: 'reschedule',
      date: newDate,
      time: newTime,
    });
  };

  const saveMeeting = async (meeting: Meeting) => {
    await mutate('/api/meetings', 'POST', meeting);
  };

  const createPackage = async (pkg: Partial<Package>) => {
    await mutate('/api/packages', 'POST', pkg);
  };

  const updatePackage = async (pkgId: string, updates: Partial<Package>) => {
    await mutate(`/api/packages/${pkgId}`, 'PATCH', updates);
  };

  const deletePackage = async (pkgId: string) => {
    await mutate(`/api/packages/${pkgId}`, 'DELETE');
  };

  const createProposal = (proposalData: Partial<Proposal>) =>
    mutate<Proposal>('/api/proposals', 'POST', proposalData);

  const updateProposalStatus = async (proposalId: string, status: ProposalStatus) => {
    await mutate(`/api/proposals/${proposalId}/status`, 'PATCH', { status });
  };

  const saveUser = async (userData: Partial<User>) => {
    if (userData.id) {
      await mutate(`/api/users/${userData.id}`, 'PATCH', userData);
    } else {
      await mutate('/api/users', 'POST', userData);
    }
  };

  const updateUserStatus = async (userId: string, status: 'ACTIVE' | 'INACTIVE') => {
    await mutate(`/api/users/${userId}/status`, 'PATCH', { status });
  };

  const saveMaster = async (
    resource: string,
    data: { id?: string } & Record<string, unknown>
  ) => {
    if (data.id) {
      await mutate(`/api/master/${resource}/${data.id}`, 'PATCH', data);
    } else {
      await mutate(`/api/master/${resource}`, 'POST', data);
    }
  };

  const saveService = async (service: Partial<ServiceType>) => {
    await saveMaster('services', service as Record<string, unknown>);
  };

  const saveChannelSource = async (source: Partial<ChannelSource>) => {
    await saveMaster('channel-sources', source as Record<string, unknown>);
  };

  const deleteChannelSource = async (id: string) => {
    await mutate(`/api/master/channel-sources/${id}`, 'DELETE');
  };

  const saveLeadStatus = async (status: Partial<LeadStatus>) => {
    await saveMaster('lead-statuses', status as Record<string, unknown>);
  };

  const deleteLeadStatus = async (id: string) => {
    await mutate(`/api/master/lead-statuses/${id}`, 'DELETE');
  };

  const saveBrand = async (brand: Partial<Brand>) => {
    if (brand.id) await mutate(`/api/brands/${brand.id}`, 'PATCH', brand);
    else await mutate('/api/brands', 'POST', brand);
  };

  const deleteBrand = async (id: string) => {
    await mutate(`/api/brands/${id}`, 'DELETE');
  };

  const saveDeveloper = async (developer: Partial<Developer>) => {
    if (developer.id) await mutate(`/api/developers/${developer.id}`, 'PATCH', developer);
    else await mutate('/api/developers', 'POST', developer);
  };

  const deleteDeveloper = async (id: string) => {
    await mutate(`/api/developers/${id}`, 'DELETE');
  };

  const saveCountry = async (country: Partial<Country>) => {
    await saveMaster('countries', country as Record<string, unknown>);
  };

  const updateAISettings = async (settings: Partial<AISettings>) => {
    await mutate('/api/ai-settings', 'PATCH', settings);
  };

  const markNotificationRead = async (id: string) => {
    try {
      await apiRequest(`/api/notifications/${id}`, { method: 'PATCH' });
      await refresh();
    } catch (error) {
      setApiError(errorMessage(error));
    }
  };

  const markAllNotificationsRead = async () => {
    try {
      await apiRequest('/api/notifications', { method: 'PATCH' });
      await refresh();
    } catch (error) {
      setApiError(errorMessage(error));
    }
  };

  const resetDemoData = async () => {
    await mutate('/api/admin/reset', 'POST');
  };

  // ---- Billing, invoices & payments ----

  const createBillingPlan = (data: Record<string, unknown>) =>
    mutate<BillingPlan>('/api/billing-plans', 'POST', data);

  const updateBillingPlanStatus = async (planId: string, action: string) => {
    await mutate(`/api/billing-plans/${planId}`, 'PATCH', { action });
  };

  const updateMilestoneStatus = async (milestoneId: string, action: string) => {
    await mutate(`/api/milestones/${milestoneId}`, 'PATCH', { action });
  };

  const createInvoice = (data: Record<string, unknown>) =>
    mutate<Invoice>('/api/invoices', 'POST', data);

  const updateInvoiceDraft = async (invoiceId: string, data: Record<string, unknown>) => {
    await mutate(`/api/invoices/${invoiceId}`, 'PATCH', data);
  };

  const sendInvoice = (invoiceId: string, opts?: { manual?: boolean }) =>
    mutate<{ invoice: Invoice; email: { status: string; error?: string; skipped?: boolean } }>(
      `/api/invoices/${invoiceId}/send`,
      'POST',
      { manual: Boolean(opts?.manual) }
    );

  const voidInvoice = async (invoiceId: string, reason?: string) => {
    await mutate(`/api/invoices/${invoiceId}/void`, 'POST', { reason });
  };

  const recordPayment = async (
    invoiceId: string,
    data: { amount: number; paidAt?: string; method?: PaymentMethod; reference?: string; notes?: string }
  ) => {
    await mutate(`/api/invoices/${invoiceId}/payments`, 'POST', data);
  };

  const updateInvoiceSettings = async (settings: Partial<InvoiceSettings>) => {
    await mutate('/api/invoice-settings', 'PATCH', settings);
  };

  const runBillingSweep = async () => {
    const result = await mutate<{ ok: boolean; summary: Record<string, number> }>(
      '/api/cron/billing',
      'POST',
      {}
    );
    return result?.summary || null;
  };

  const can = useCallback(
    (permission: Permission) => hasPermission(currentUser.role, permission),
    [currentUser.role]
  );

  const unreadNotificationCount = snapshot.notifications.filter((n) => n.status === 'UNREAD').length;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3 text-slate-500">
          <div className="w-8 h-8 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin" />
          <p className="text-xs font-semibold uppercase tracking-wider">Loading NexusCRM workspace…</p>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-6 text-center space-y-4">
          <h1 className="text-base font-bold text-slate-900">Could not load your workspace</h1>
          <p className="text-xs text-slate-500 leading-relaxed">{loadError}</p>
          <p className="text-[11px] text-slate-400">
            Make sure MongoDB is running and the database has been seeded (npm run db:push &amp;&amp; npm run db:seed).
          </p>
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={logout}
              className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <CRMContext.Provider
      value={{
        currentUser,
        users: snapshot.users,
        logout,
        isAuthenticated: true,
        countries: snapshot.countries,
        services: snapshot.services,
        brands: snapshot.brands,
        developers: snapshot.developers,
        channelSources: snapshot.channelSources,
        leadStatuses: snapshot.leadStatuses,
        clients: snapshot.clients,
        leads: snapshot.leads,
        conversations: snapshot.conversations,
        messages: snapshot.messages,
        followUps: snapshot.followUps,
        meetings: snapshot.meetings,
        packages: snapshot.packages,
        proposals: snapshot.proposals,
        activities: snapshot.activities,
        notifications: snapshot.notifications,
        auditLogs: snapshot.auditLogs,
        aiSettings: snapshot.aiSettings,
        billingPlans: snapshot.billingPlans,
        milestones: snapshot.milestones,
        invoices: snapshot.invoices,
        payments: snapshot.payments,
        emailLogs: snapshot.emailLogs,
        invoiceSettings: snapshot.invoiceSettings,
        can,
        createBillingPlan,
        updateBillingPlanStatus,
        updateMilestoneStatus,
        createInvoice,
        updateInvoiceDraft,
        sendInvoice,
        voidInvoice,
        recordPayment,
        updateInvoiceSettings,
        runBillingSweep,
        createLead,
        updateLead,
        reassignLead,
        changeLeadStatus,
        archiveLead,
        deleteLead,
        bulkAssignLeads,
        bulkUpdateLeadStatus,
        updateClient,
        sendMessage,
        createFollowUp,
        completeFollowUp,
        rescheduleFollowUp,
        saveMeeting,
        createPackage,
        updatePackage,
        deletePackage,
        createProposal,
        updateProposalStatus,
        saveUser,
        updateUserStatus,
        saveService,
        saveChannelSource,
        deleteChannelSource,
        saveLeadStatus,
        deleteLeadStatus,
        saveBrand,
        deleteBrand,
        saveDeveloper,
        deleteDeveloper,
        saveCountry,
        updateAISettings,
        unreadNotificationCount,
        markNotificationRead,
        markAllNotificationsRead,
        activeLeadId,
        setActiveLeadId,
        currentView,
        setCurrentView,
        addLeadModalOpen,
        setAddLeadModalOpen,
        apiError,
        clearApiError: () => setApiError(null),
        refresh,
        resetDemoData,
      }}
    >
      {children}
    </CRMContext.Provider>
  );
};

export const useCRM = () => {
  const context = useContext(CRMContext);
  if (!context) {
    throw new Error('useCRM must be used within a CRMProvider');
  }
  return context;
};
