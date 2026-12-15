export type Role = 'ADMIN' | 'MANAGER' | 'SALES' | 'FINANCE' | 'VIEWER';

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: Role;
  status: 'ACTIVE' | 'INACTIVE';
  timezone: string;
  avatar?: string;
  targetMonthlyRevenue?: number;
  createdAt: string;
}

export interface Country {
  id: string;
  name: string;
  code: string;
  flag: string;
  preferredLanguage: string;
  tone: 'Professional' | 'Polite' | 'Direct' | 'Formal' | 'Friendly';
  formality: 'High' | 'Medium' | 'Standard';
  communicationGuidelines: string;
}

export interface ServiceType {
  id: string;
  name: string;
  code: string;
  description: string;
  basePrice?: number | null;
  active: boolean;
}

export type SystemStageKey =
  | 'NEW'
  | 'CONTACTED'
  | 'FOLLOW_UP_SCHEDULED'
  | 'WON'
  | 'LOST'
  | 'UNASSIGNED'
  | 'ASSIGNED';

export interface ChannelSource {
  id: string;
  name: string;
  code: string;
  icon: string;
  color: string;
  active: boolean;
  order: number;
  canBeChannel: boolean;
  brandId?: string;
  createdAt?: string;
  updatedAt?: string;
}

/** Backwards-compatible alias: the unified channel/source catalog replaced LeadSource. */
export type LeadSource = ChannelSource;

export interface Brand {
  id: string;
  name: string;
  code: string;
  logoUrl?: string;
  color: string;
  active: boolean;
  isDefault: boolean;
  order: number;
  companyName: string;
  companyAddress: string;
  companyEmail: string;
  companyPhone: string;
  taxId: string;
  bankDetails: string;
  invoicePrefix: string;
  footerNote: string;
  currency: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Developer {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatarUrl?: string;
  color: string;
  skills: string[];
  active: boolean;
  order: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface LeadStatus {
  id: string;
  name: string;
  code: string;
  description: string;
  color: string; // Tailwind color classes
  stageOrder: number;
  isClosed: boolean;
  isWon: boolean;
  isLost: boolean;
  active: boolean;
  isDefault: boolean;
  showInKanban: boolean;
  systemKey?: SystemStageKey | null;
}

export interface Client {
  id: string;
  name: string;
  companyName: string;
  countryId: string;
  city: string;
  timezone: string;
  email: string;
  phone: string;
  whatsapp: string;
  preferredLanguage: string;
  notes: string;
  billingEmail?: string;
  billingAddress?: string;
  taxId?: string;
  brandId?: string;
  developerId?: string;
  sourceId?: string;
  createdAt: string;
  updatedAt: string;
}

export type LeadPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export interface Lead {
  id: string;
  leadNumber: string; // e.g. LEAD-1024
  title: string;
  clientId: string;
  brandId?: string;
  serviceId: string;
  sourceId: string;
  assignedToId: string;
  statusId: string;
  priority: LeadPriority;
  expectedValue: number;
  currency: string;
  description: string;
  notes: string;
  leadHitAt: string;
  createdAt: string;
  updatedAt: string;
  archived?: boolean;
}

export interface LeadAssignment {
  id: string;
  leadId: string;
  assignedFromId: string | null;
  assignedToId: string;
  assignedById: string;
  assignedAt: string;
  reason: string;
}

export interface Conversation {
  id: string;
  leadId: string;
  channelId: string;
  startedAt: string;
  endedAt?: string;
  unreadCount?: number;
}

export type SenderType = 'CLIENT' | 'SALES' | 'AI';

export interface MessageAttachment {
  id: string;
  filename: string;
  fileSize: string;
  fileType: string;
  url: string;
}

export interface Message {
  id: string;
  conversationId: string;
  leadId: string;
  senderType: SenderType;
  senderId: string;
  message: string;
  messageAt: string;
  attachments?: MessageAttachment[];
  aiGenerated: boolean;
  channelId: string;
  suggestedTone?: string;
}

export type FollowUpStatus = 'SCHEDULED' | 'DUE' | 'COMPLETED' | 'OVERDUE' | 'CANCELLED';

export interface FollowUp {
  id: string;
  leadId: string;
  assignedToId: string;
  scheduledAt: string;
  completedAt?: string;
  channelId: string;
  status: FollowUpStatus;
  notes: string;
  reminderAt: string;
  message?: string;
  createdById: string;
  createdAt: string;
}

export type ActivityType =
  | 'STATUS_CHANGE'
  | 'ASSIGNMENT'
  | 'MESSAGE'
  | 'NOTE'
  | 'FOLLOWUP_SCHEDULED'
  | 'FOLLOWUP_COMPLETED'
  | 'MEETING_UPLOAD'
  | 'PROPOSAL_CREATED'
  | 'CREATED';

export interface LeadActivity {
  id: string;
  leadId: string;
  userId: string;
  activityType: ActivityType;
  description: string;
  oldValue?: string;
  newValue?: string;
  createdAt: string;
}

export interface Meeting {
  id: string;
  leadId: string;
  userId: string;
  meetingDate: string;
  title: string;
  durationMinutes: number;
  audioFileName?: string;
  audioFileSize?: string;
  audioUrl?: string;
  transcriptText?: string;
  processingStatus: 'UPLOADING' | 'PROCESSING' | 'TRANSCRIBING' | 'ANALYZING' | 'COMPLETED' | 'FAILED';
  summary?: string;
  requirements?: string[];
  servicesRequested?: string[];
  budget?: string;
  timeline?: string;
  concerns?: string[];
  objections?: string[];
  decisions?: string[];
  actionItems?: string[];
  nextSteps?: string[];
  createdAt: string;
}

export interface Package {
  id: string;
  name: string;
  tier: 'BASIC' | 'PROFESSIONAL' | 'ENTERPRISE' | 'CUSTOM';
  description: string;
  features: string[];
  price: number;
  currency: string;
  deliveryDays: number;
  terms: string;
  active: boolean;
  badge?: string;
  imageUrl?: string;
}

export interface ProposalTemplate {
  id: string;
  name: string;
  description: string;
  defaultSections: string[];
  active: boolean;
}

export type ProposalStatus = 'DRAFT' | 'GENERATED' | 'SENT' | 'VIEWED' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED';

export interface Proposal {
  id: string;
  proposalNumber: string; // PROP-2026-101
  leadId: string;
  clientId: string;
  brandId?: string;
  createdById: string;
  templateId?: string;
  title: string;
  projectOverview: string;
  requirements: string[];
  scope: string[];
  deliverables: string[];
  packageId?: string;
  packageName?: string;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  currency: string;
  status: ProposalStatus;
  validUntil: string;
  terms: string;
  pdfGenerated?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type NotificationType =
  | 'FOLLOW_UP_REMINDER'
  | 'NEW_LEAD'
  | 'LEAD_REASSIGNED'
  | 'OVERDUE_FOLLOW_UP'
  | 'PROPOSAL_READY'
  | 'MEETING_PROCESSING_COMPLETE'
  | 'FOLLOWUP_DUE'
  | 'LEAD_STATUS_CHANGED'
  | 'PROPOSAL_STATUS_CHANGED'
  | 'CLIENT_MESSAGE'
  | 'BILLING_PLAN_ACTIVATED'
  | 'BILLING_PLAN_PAUSED'
  | 'BILLING_PLAN_CANCELLED'
  | 'BILLING_PLAN_COMPLETED'
  | 'INVOICE_CREATED'
  | 'INVOICE_ISSUED'
  | 'INVOICE_DUE_SOON'
  | 'INVOICE_DUE_TODAY'
  | 'INVOICE_OVERDUE'
  | 'PAYMENT_RECEIVED'
  | 'MILESTONE_COMPLETED'
  | 'MILESTONE_APPROVED'
  | 'MILESTONE_OVERDUE'
  | 'USER_WELCOME'
  | 'USER_ROLE_CHANGED';

export interface CRMNotification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedLeadId?: string;
  entityType?: string;
  entityId?: string;
  actionUrl?: string;
  status: 'UNREAD' | 'READ';
  createdAt: string;
}

export type Notification = CRMNotification;

export interface AuditLog {
  id: string;
  userId: string;
  userName: string;
  action: string;
  entityType:
    | 'LEAD'
    | 'USER'
    | 'PROPOSAL'
    | 'PACKAGE'
    | 'SETTING'
    | 'STATUS'
    | 'BILLING_PLAN'
    | 'INVOICE'
    | 'PAYMENT'
    | 'MILESTONE';
  entityId: string;
  oldValue?: string;
  newValue?: string;
  timestamp: string;
}

export interface AISettings {
  provider: 'gemini' | 'custom';
  model: string;
  temperature: number;
  maxTokens: number;
  enableReplies: boolean;
  enableSummaries: boolean;
  enableTranscription: boolean;
  enableProposals: boolean;
  enableFollowUps: boolean;
  hasApiKey: boolean;
}

// ---------------------------------------------------------------------------
// Billing, milestones & invoices
// ---------------------------------------------------------------------------

export type BillingType = 'RECURRING' | 'INSTALLMENTS' | 'MILESTONE' | 'HYBRID';
export type BillingStatus = 'DRAFT' | 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'CANCELLED';
export type BillingInterval = 'MONTHLY' | 'QUARTERLY' | 'YEARLY' | 'ONE_TIME';
export type MilestoneStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'APPROVED' | 'CANCELLED';
export type InvoiceStatus =
  | 'DRAFT'
  | 'SCHEDULED'
  | 'SENT'
  | 'PARTIALLY_PAID'
  | 'PAID'
  | 'OVERDUE'
  | 'VOID';
export type PaymentMethod = 'BANK_TRANSFER' | 'CASH' | 'CARD' | 'OTHER';
export type EmailStatus = 'PENDING' | 'SENT' | 'FAILED' | 'SKIPPED';

export interface InvoiceLineItem {
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
}

export interface BillingPlan {
  id: string;
  name: string;
  type: BillingType;
  status: BillingStatus;
  clientId: string;
  brandId?: string;
  leadId?: string;
  proposalId?: string;
  packageId?: string;
  currency: string;
  totalValue: number;
  interval: BillingInterval;
  startDate: string;
  endDate?: string;
  billingDay?: number;
  autoRenew: boolean;
  gracePeriodDays: number;
  nextInvoiceAt?: string;
  reminderDaysBefore: number[];
  notes: string;
  ownerId: string;
  createdById: string;
  createdAt: string;
  updatedAt: string;
}

export interface Milestone {
  id: string;
  planId: string;
  title: string;
  description: string;
  amount: number;
  percentage?: number;
  dueDate: string;
  order: number;
  status: MilestoneStatus;
  completedAt?: string;
  approvedAt?: string;
  overdueNotifiedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  clientId: string;
  brandId?: string;
  leadId?: string;
  proposalId?: string;
  planId?: string;
  milestoneId?: string;
  title: string;
  description: string;
  items: InvoiceLineItem[];
  subtotal: number;
  discount: number;
  tax: number;
  taxRate: number;
  total: number;
  amountPaid: number;
  currency: string;
  status: InvoiceStatus;
  issueDate: string;
  dueDate: string;
  sentAt?: string;
  viewedAt?: string;
  paidAt?: string;
  voidedAt?: string;
  notes: string;
  terms: string;
  publicToken?: string;
  periodStart?: string;
  periodEnd?: string;
  cycle?: number;
  createdById: string;
  createdAt: string;
  updatedAt: string;
}

export interface Payment {
  id: string;
  invoiceId: string;
  clientId: string;
  amount: number;
  currency: string;
  paidAt: string;
  method: PaymentMethod;
  reference: string;
  notes: string;
  recordedById: string;
  createdAt: string;
}

export interface EmailLog {
  id: string;
  to: string;
  cc?: string;
  subject: string;
  template: string;
  status: EmailStatus;
  provider: string;
  providerMessageId?: string;
  error?: string;
  relatedEntityType?: string;
  relatedEntityId?: string;
  idempotencyKey?: string;
  createdAt: string;
  sentAt?: string;
}

export interface InvoiceSettings {
  id: string;
  companyName: string;
  companyAddress: string;
  companyEmail: string;
  companyPhone: string;
  taxId: string;
  bankDetails: string;
  defaultCurrency: string;
  defaultTaxRate: number;
  defaultTerms: string;
  defaultDueDays: number;
  invoicePrefix: string;
  footerNote: string;
  reminderDaysBefore: number[];
  reminderDaysAfter: number[];
}
