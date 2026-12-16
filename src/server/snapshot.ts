import { prisma } from '@/lib/prisma';
import { toClient } from '@/lib/ids';
import { publicUserSelect } from '@/server/authz';
import { canViewAllLeads, hasPermission } from '@/lib/permissions';
import type {
  AISettings,
  AuditLog,
  BillingPlan,
  Brand,
  ChannelSource,
  Client,
  Developer,
  Conversation,
  Country,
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
  Proposal,
  ServiceType,
  User as CrmUser,
} from '@/types/crm';

export interface CrmSnapshot {
  users: CrmUser[];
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
}

const aiSettingsSelect = {
  provider: true,
  model: true,
  temperature: true,
  maxTokens: true,
  enableReplies: true,
  enableSummaries: true,
  enableTranscription: true,
  enableProposals: true,
  enableFollowUps: true,
} as const;

const DEFAULT_INVOICE_SETTINGS: InvoiceSettings = {
  id: 'default',
  companyName: 'DealForge Digital Solutions',
  companyAddress: 'London • New York • Singapore • Dubai',
  companyEmail: 'billing@dealforgecrm.io',
  companyPhone: '',
  taxId: '',
  bankDetails:
    'Bank: First Global Bank\nAccount Name: DealForge Digital Solutions\nAccount No: 0000-0000-0000\nSWIFT: DFGB2X',
  defaultCurrency: 'USD',
  defaultTaxRate: 0,
  defaultTerms: 'Payment due within 15 days of invoice date.',
  defaultDueDays: 15,
  invoicePrefix: 'INV',
  footerNote: 'Thank you for your business.',
  reminderDaysBefore: [7, 3, 1],
  reminderDaysAfter: [1, 7, 14],
};

/**
 * Returns the complete data set the client CRMContext needs, scoped by the
 * signed-in user's role and permissions:
 *  - ADMIN: everything
 *  - MANAGER / VIEWER: all sales data + billing (read-only for VIEWER)
 *  - FINANCE: read-only sales context + all billing data
 *  - SALES: only leads assigned to them (+ related records and billing)
 */
export async function getSnapshot(user: CrmUser): Promise<CrmSnapshot> {
  const viewAllLeads = canViewAllLeads(user.role);
  const isAdminUser = user.role === 'ADMIN';
  const isFinance = user.role === 'FINANCE';

  const [rawUsers, countries, services, brands, developers, channelSources, leadStatuses, packages, aiSettings, invoiceSettingsRow] =
    await Promise.all([
      prisma.user.findMany({ select: publicUserSelect, orderBy: { createdAt: 'asc' } }),
      prisma.country.findMany(),
      prisma.serviceType.findMany(),
      prisma.brand.findMany({ orderBy: { order: 'asc' } }),
      prisma.developer.findMany({ orderBy: { order: 'asc' } }),
      prisma.channelSource.findMany({ orderBy: { order: 'asc' } }),
      prisma.leadStatus.findMany({ orderBy: { stageOrder: 'asc' } }),
      prisma.package.findMany(),
      prisma.aiSettings.findUnique({ where: { id: 'default' }, select: aiSettingsSelect }),
      prisma.invoiceSettings.findUnique({ where: { id: 'default' } }),
    ]);

  const canManageUsers = hasPermission(user.role, 'users:manage');
  const users = rawUsers.map((u) =>
    canManageUsers ? u : { ...u, phone: '', targetMonthlyRevenue: undefined }
  );

  const base = {
    users,
    countries,
    services,
    brands,
    developers,
    channelSources,
    leadStatuses,
    packages,
    aiSettings: aiSettings
      ? { ...aiSettings, hasApiKey: Boolean(process.env.GEMINI_API_KEY) }
      : {
          provider: 'gemini' as const,
          model: process.env.GEMINI_MODEL || 'gemini-3.8-flash',
          temperature: 0.7,
          maxTokens: 2048,
          enableReplies: true,
          enableSummaries: true,
          enableTranscription: true,
          enableProposals: true,
          enableFollowUps: true,
          hasApiKey: Boolean(process.env.GEMINI_API_KEY),
        },
    invoiceSettings:
      hasPermission(user.role, 'invoice-settings:manage') && invoiceSettingsRow
        ? invoiceSettingsRow
        : DEFAULT_INVOICE_SETTINGS,
  };

  const [notifications, auditLogs] = await Promise.all([
    prisma.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } }),
    isAdminUser ? prisma.auditLog.findMany({ orderBy: { timestamp: 'desc' } }) : Promise.resolve([]),
  ]);

  // ---- FINANCE: read-only sales context + full billing access ----
  if (isFinance) {
    const [clients, leads, proposals, billingPlans, invoices, payments, emailLogs] = await Promise.all([
      prisma.client.findMany(),
      prisma.lead.findMany({ orderBy: { createdAt: 'desc' } }),
      prisma.proposal.findMany({ orderBy: { createdAt: 'desc' } }),
      prisma.billingPlan.findMany({ orderBy: { createdAt: 'desc' } }),
      prisma.invoice.findMany({ orderBy: { createdAt: 'desc' } }),
      prisma.payment.findMany({ orderBy: { paidAt: 'desc' } }),
      prisma.emailLog.findMany({ orderBy: { createdAt: 'desc' }, take: 200 }),
    ]);
    const planIds = billingPlans.map((p) => p.id);
    const milestones = await prisma.milestone.findMany({
      where: { planId: { in: planIds } },
      orderBy: [{ dueDate: 'asc' }],
    });

    return toClient<CrmSnapshot>({
      ...base,
      clients,
      leads,
      conversations: [],
      messages: [],
      followUps: [],
      meetings: [],
      proposals,
      activities: [],
      notifications,
      auditLogs: [],
      billingPlans,
      milestones,
      invoices,
      payments,
      emailLogs,
    });
  }

  // ---- ADMIN / MANAGER / VIEWER: all sales data + billing ----
  if (viewAllLeads) {
    const [
      clients,
      leads,
      conversations,
      messages,
      followUps,
      meetings,
      proposals,
      activities,
      billingPlans,
      invoices,
      payments,
      emailLogs,
    ] = await Promise.all([
      prisma.client.findMany(),
      prisma.lead.findMany({ orderBy: { createdAt: 'desc' } }),
      prisma.conversation.findMany({ orderBy: { startedAt: 'desc' } }),
      prisma.message.findMany({ orderBy: { messageAt: 'asc' } }),
      prisma.followUp.findMany({ orderBy: { scheduledAt: 'asc' } }),
      prisma.meeting.findMany({ orderBy: { meetingDate: 'desc' } }),
      prisma.proposal.findMany({ orderBy: { createdAt: 'desc' } }),
      prisma.leadActivity.findMany({ orderBy: { createdAt: 'desc' } }),
      prisma.billingPlan.findMany({ orderBy: { createdAt: 'desc' } }),
      prisma.invoice.findMany({ orderBy: { createdAt: 'desc' } }),
      prisma.payment.findMany({ orderBy: { paidAt: 'desc' } }),
      prisma.emailLog.findMany({ orderBy: { createdAt: 'desc' }, take: 200 }),
    ]);
    const planIds = billingPlans.map((p) => p.id);
    const milestones = await prisma.milestone.findMany({
      where: { planId: { in: planIds } },
      orderBy: [{ dueDate: 'asc' }],
    });

    return toClient<CrmSnapshot>({
      ...base,
      clients,
      leads,
      conversations,
      messages,
      followUps,
      meetings,
      proposals,
      activities,
      notifications,
      auditLogs,
      billingPlans,
      milestones,
      invoices,
      payments,
      emailLogs,
    });
  }

  // ---- SALES: only leads assigned to the signed-in user, with related records ----
  const myLeads = await prisma.lead.findMany({
    where: { assignedToId: user.id },
    orderBy: { createdAt: 'desc' },
  });
  const leadIds = myLeads.map((lead) => lead.id);
  const leadScope = { leadId: { in: leadIds } };

  const [clients, conversations, messages, followUps, meetings, proposals, activities] =
    await Promise.all([
      prisma.client.findMany({ where: { leads: { some: { assignedToId: user.id } } } }),
      prisma.conversation.findMany({ where: leadScope, orderBy: { startedAt: 'desc' } }),
      prisma.message.findMany({ where: leadScope, orderBy: { messageAt: 'asc' } }),
      prisma.followUp.findMany({
        where: { OR: [{ leadId: { in: leadIds } }, { assignedToId: user.id }] },
        orderBy: { scheduledAt: 'asc' },
      }),
      prisma.meeting.findMany({ where: leadScope, orderBy: { meetingDate: 'desc' } }),
      prisma.proposal.findMany({ where: leadScope, orderBy: { createdAt: 'desc' } }),
      prisma.leadActivity.findMany({ where: leadScope, orderBy: { createdAt: 'desc' } }),
    ]);

  const clientIds = clients.map((c) => c.id);
  const billingPlans = await prisma.billingPlan.findMany({
    where: { OR: [{ leadId: { in: leadIds } }, { clientId: { in: clientIds } }] },
    orderBy: { createdAt: 'desc' },
  });
  const planIds = billingPlans.map((p) => p.id);
  const [milestones, invoices] = await Promise.all([
    prisma.milestone.findMany({ where: { planId: { in: planIds } }, orderBy: [{ dueDate: 'asc' }] }),
    prisma.invoice.findMany({
      where: { OR: [{ leadId: { in: leadIds } }, { clientId: { in: clientIds } }] },
      orderBy: { createdAt: 'desc' },
    }),
  ]);
  const invoiceIds = invoices.map((i) => i.id);
  const [payments, emailLogs] = await Promise.all([
    prisma.payment.findMany({ where: { invoiceId: { in: invoiceIds } }, orderBy: { paidAt: 'desc' } }),
    prisma.emailLog.findMany({
      where: { relatedEntityType: 'INVOICE', relatedEntityId: { in: invoiceIds } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
  ]);

  return toClient<CrmSnapshot>({
    ...base,
    clients,
    leads: myLeads,
    conversations,
    messages,
    followUps,
    meetings,
    proposals,
    activities,
    notifications,
    auditLogs: [],
    billingPlans,
    milestones,
    invoices,
    payments,
    emailLogs,
  });
}
