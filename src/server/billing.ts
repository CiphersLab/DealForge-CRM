import { randomBytes } from 'crypto';
import { prisma } from '@/lib/prisma';
import { newId, numberOr, toClient, toDate } from '@/lib/ids';
import { hasPermission } from '@/lib/permissions';
import { effectiveInvoiceSettings } from '@/lib/brand';
import { ApiError } from '@/server/authz';
import {
  addActivity,
  addNotification,
  addMonthsUtc,
  addUtcDays,
  diffUtcDays,
  nextSequence,
  recordAudit,
  startOfUtcDay,
} from '@/server/audit';
import {
  sendInvoiceNotificationEmail,
  type InvoiceEmailKind,
  type SendEmailResult,
} from '@/server/email';
import type {
  BillingInterval,
  BillingStatus,
  BillingType,
  Invoice as PrismaInvoice,
  InvoiceStatus,
  MilestoneStatus,
  PaymentMethod,
  Prisma,
} from '@prisma/client';
import type {
  BillingPlan,
  Brand,
  Client,
  Invoice,
  InvoiceLineItem,
  InvoiceSettings,
  Milestone,
  Payment,
  User as CrmUser,
} from '@/types/crm';

const BILLING_TYPES: BillingType[] = ['RECURRING', 'INSTALLMENTS', 'MILESTONE'];
const INTERVALS: BillingInterval[] = ['MONTHLY', 'QUARTERLY', 'YEARLY'];
const PAYMENT_METHODS: PaymentMethod[] = ['BANK_TRANSFER', 'CASH', 'CARD', 'OTHER'];

function round2(value: number): number {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function parseDate(value: unknown, label: string, fallback?: Date): Date {
  if (value === undefined || value === null || value === '') {
    if (fallback) return fallback;
    throw new ApiError(400, `${label} is required.`);
  }
  try {
    return toDate(value);
  } catch {
    throw new ApiError(400, `${label} is invalid.`);
  }
}

function parseOptionalDate(value: unknown, label: string): Date | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  return parseDate(value, label);
}

function cleanText(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function intervalMonths(interval: BillingInterval): number {
  if (interval === 'MONTHLY') return 1;
  if (interval === 'QUARTERLY') return 3;
  if (interval === 'YEARLY') return 12;
  return 0;
}

function publicToken(): string {
  return randomBytes(24).toString('hex');
}

function intArray(value: unknown, fallback: number[]): number[] {
  if (!Array.isArray(value)) return fallback;
  const parsed = value
    .map((v) => Math.round(Number(v)))
    .filter((n) => Number.isFinite(n) && n >= 0 && n <= 120);
  return Array.from(new Set(parsed)).sort((a, b) => b - a);
}

// ---------------------------------------------------------------------------
// Invoice settings
// ---------------------------------------------------------------------------

export async function ensureInvoiceSettings() {
  const existing = await prisma.invoiceSettings.findUnique({ where: { id: 'default' } });
  if (existing) return existing;
  return prisma.invoiceSettings.create({ data: { id: 'default' } });
}

export async function getInvoiceSettings(): Promise<InvoiceSettings> {
  return toClient<InvoiceSettings>(await ensureInvoiceSettings());
}

export async function updateInvoiceSettings(
  user: CrmUser,
  data: Record<string, unknown>
): Promise<InvoiceSettings> {
  if (!hasPermission(user.role, 'invoice-settings:manage')) {
    throw new ApiError(403, 'Your role cannot change invoice settings.');
  }
  const existing = await ensureInvoiceSettings();
  const update: Record<string, unknown> = {};
  for (const key of [
    'companyName',
    'companyAddress',
    'companyEmail',
    'companyPhone',
    'taxId',
    'bankDetails',
    'defaultCurrency',
    'defaultTerms',
    'invoicePrefix',
    'footerNote',
  ] as const) {
    if (typeof data[key] === 'string') update[key] = data[key];
  }
  if (data.defaultTaxRate !== undefined) {
    update.defaultTaxRate = Math.min(100, Math.max(0, numberOr(data.defaultTaxRate, existing.defaultTaxRate)));
  }
  if (data.defaultDueDays !== undefined) {
    update.defaultDueDays = Math.min(365, Math.max(0, Math.round(numberOr(data.defaultDueDays, existing.defaultDueDays))));
  }
  if (data.reminderDaysBefore !== undefined) {
    update.reminderDaysBefore = intArray(data.reminderDaysBefore, existing.reminderDaysBefore);
  }
  if (data.reminderDaysAfter !== undefined) {
    update.reminderDaysAfter = intArray(data.reminderDaysAfter, existing.reminderDaysAfter);
  }
  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.invoiceSettings.update({ where: { id: 'default' }, data: update });
    await recordAudit(tx, user, 'UPDATE_INVOICE_SETTINGS', 'SETTING', 'invoice_settings');
    return result;
  });
  return toClient<InvoiceSettings>(updated);
}

// ---------------------------------------------------------------------------
// Bill numbering & invoice creation helpers
// ---------------------------------------------------------------------------

async function nextInvoiceNumber(
  tx: Prisma.TransactionClient,
  settings: { invoicePrefix: string },
  now: Date,
  brand?: { id: string; invoicePrefix: string } | null
): Promise<string> {
  const seq = await nextSequence(tx, brand ? `invoice:${brand.id}` : 'invoice');
  const rawPrefix = brand?.invoicePrefix || settings.invoicePrefix || 'INV';
  const prefix = rawPrefix.toUpperCase().replace(/[^A-Z0-9-]/g, '') || 'INV';
  return `${prefix}-${now.getUTCFullYear()}-${String(seq).padStart(4, '0')}`;
}

async function resolveDefaultBrand(explicitBrandId?: string | null) {
  if (explicitBrandId) {
    const brand = await prisma.brand.findUnique({ where: { id: explicitBrandId } });
    if (brand) return brand;
  }
  return (
    (await prisma.brand.findFirst({ where: { isDefault: true, active: true } })) ||
    (await prisma.brand.findFirst({ where: { active: true }, orderBy: { order: 'asc' } }))
  );
}

function normalizeLineItems(raw: unknown): { items: InvoiceLineItem[]; subtotal: number } {
  if (!Array.isArray(raw)) throw new ApiError(400, 'At least one line item is required.');
  const items: InvoiceLineItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    const description = cleanText(item.description).trim();
    const quantity = numberOr(item.quantity, 1);
    const unitPrice = numberOr(item.unitPrice, 0);
    if (!description || quantity <= 0 || unitPrice < 0) continue;
    items.push({
      description,
      quantity,
      unitPrice: round2(unitPrice),
      amount: round2(quantity * unitPrice),
    });
  }
  if (items.length === 0) throw new ApiError(400, 'At least one valid line item is required.');
  const subtotal = round2(items.reduce((sum, item) => sum + item.amount, 0));
  if (subtotal <= 0) throw new ApiError(400, 'Invoice total must be greater than zero.');
  return { items, subtotal };
}

function computeTotals(subtotal: number, discountRaw: unknown, taxRateRaw: unknown) {
  const discount = Math.min(subtotal, Math.max(0, round2(numberOr(discountRaw, 0))));
  const taxRate = Math.min(100, Math.max(0, numberOr(taxRateRaw, 0)));
  const taxable = Math.max(0, round2(subtotal - discount));
  const tax = round2((taxable * taxRate) / 100);
  const total = round2(taxable + tax);
  return { discount, taxRate, tax, total };
}

interface ScheduleLine {
  title: string;
  description?: string;
  amount?: number;
  percentage?: number;
  dueDate: Date;
}

function buildScheduleLines(
  raw: unknown,
  totalValueRaw: unknown,
  label: 'installment' | 'milestone'
): { lines: ScheduleLine[]; totalValue: number } {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new ApiError(400, `At least one ${label} is required.`);
  }
  const declaredTotal = Math.max(0, numberOr(totalValueRaw, 0));
  const parsed = raw.map((entry, index) => {
    if (!entry || typeof entry !== 'object') throw new ApiError(400, `Invalid ${label} entry.`);
    const item = entry as Record<string, unknown>;
    return {
      title: cleanText(item.title, `${label === 'installment' ? 'Tranche' : 'Milestone'} ${index + 1}`),
      description: cleanText(item.description, ''),
      amount: item.amount !== undefined && item.amount !== '' ? numberOr(item.amount, NaN) : undefined,
      percentage: item.percentage !== undefined && item.percentage !== '' ? numberOr(item.percentage, NaN) : undefined,
      dueDate: parseDate(item.dueDate, `${label} ${index + 1} due date`),
    };
  });

  const needsTotal = parsed.some((p) => !(typeof p.amount === 'number' && Number.isFinite(p.amount) && p.amount > 0));
  if (needsTotal && declaredTotal <= 0) {
    throw new ApiError(400, 'Total contract value is required when amounts are given as percentages.');
  }

  const lines: ScheduleLine[] = parsed.map((p) => {
    let amount: number;
    if (typeof p.amount === 'number' && Number.isFinite(p.amount) && p.amount > 0) {
      amount = round2(p.amount);
    } else if (typeof p.percentage === 'number' && Number.isFinite(p.percentage) && p.percentage > 0) {
      amount = round2((declaredTotal * p.percentage) / 100);
    } else {
      throw new ApiError(400, 'Each schedule entry needs an amount or percentage.');
    }
    if (amount <= 0) throw new ApiError(400, 'Schedule amounts must be greater than zero.');
    return { ...p, amount };
  });

  const totalValue = round2(lines.reduce((sum, line) => sum + (line.amount || 0), 0));
  return { lines, totalValue };
}

function computeNextRecurringDate(
  current: Date,
  plan: { startDate: Date; interval: BillingInterval; endDate?: Date | null; autoRenew: boolean }
): Date | null {
  const months = intervalMonths(plan.interval);
  if (months <= 0) return null;
  const next = addMonthsUtc(current, months);
  if (plan.endDate && next > plan.endDate) return null;
  if (!plan.endDate && !plan.autoRenew) {
    const oneYear = addMonthsUtc(plan.startDate, 12);
    if (next > oneYear) return null;
  }
  return next;
}

function periodLabel(start: Date, endExclusive: Date): string {
  const fmt = (d: Date) =>
    d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  return `${fmt(start)} – ${fmt(addUtcDays(endExclusive, -1))}`;
}

// ---------------------------------------------------------------------------
// Billing plan creation & lifecycle
// ---------------------------------------------------------------------------

interface CreatePlanInput {
  name?: string;
  type?: string;
  clientId?: string;
  brandId?: string;
  leadId?: string;
  proposalId?: string;
  packageId?: string;
  currency?: string;
  totalValue?: number;
  interval?: string;
  startDate?: string;
  endDate?: string;
  billingDay?: number;
  autoRenew?: boolean;
  gracePeriodDays?: number;
  reminderDaysBefore?: number[];
  notes?: string;
  ownerId?: string;
  activate?: boolean;
  installments?: unknown;
  milestones?: unknown;
  dueDays?: number;
}

export async function createBillingPlan(
  user: CrmUser,
  raw: Record<string, unknown>
): Promise<BillingPlan> {
  if (!hasPermission(user.role, 'billing:manage')) {
    throw new ApiError(403, 'Your role cannot create billing plans.');
  }
  const data = raw as CreatePlanInput;
  const type: BillingType = BILLING_TYPES.includes(data.type as BillingType)
    ? (data.type as BillingType)
    : 'RECURRING';
  const clientId = cleanText(data.clientId);
  if (!clientId) throw new ApiError(400, 'Client is required.');
  const [client, settings, owner] = await Promise.all([
    prisma.client.findUnique({ where: { id: clientId } }),
    ensureInvoiceSettings(),
    prisma.user.findUnique({ where: { id: cleanText(data.ownerId) || user.id } }),
  ]);
  if (!client) throw new ApiError(404, 'Client not found.');
  if (!owner || owner.status !== 'ACTIVE') throw new ApiError(400, 'Plan owner is invalid.');

  const leadId = cleanText(data.leadId) || undefined;
  const proposalId = cleanText(data.proposalId) || undefined;
  const packageId = cleanText(data.packageId) || undefined;
  const [lead, proposal, pkg] = await Promise.all([
    leadId ? prisma.lead.findUnique({ where: { id: leadId } }) : Promise.resolve(null),
    proposalId ? prisma.proposal.findUnique({ where: { id: proposalId } }) : Promise.resolve(null),
    packageId ? prisma.package.findUnique({ where: { id: packageId } }) : Promise.resolve(null),
  ]);
  if (leadId && !lead) throw new ApiError(400, 'Linked lead not found.');
  if (proposalId && !proposal) throw new ApiError(400, 'Linked proposal not found.');
  if (packageId && !pkg) throw new ApiError(400, 'Linked package not found.');
  const requestedBrandId = cleanText(data.brandId) || lead?.brandId || proposal?.brandId || client.brandId || undefined;
  const brandRef = await resolveDefaultBrand(requestedBrandId);

  const now = new Date();
  const startDate = parseDate(data.startDate, 'Start date', now);
  const endDate = parseOptionalDate(data.endDate, 'End date');
  if (endDate && endDate < startDate) throw new ApiError(400, 'End date cannot be before start date.');
  const currency = cleanText(data.currency, packageId && pkg?.currency ? pkg.currency : proposal?.currency || settings.defaultCurrency || 'USD');
  const name =
    cleanText(data.name).trim() ||
    (type === 'RECURRING'
      ? `${client.companyName} — ${cleanText(data.interval, 'MONTHLY').toLowerCase()} retainer`
      : type === 'INSTALLMENTS'
        ? `${client.companyName} — payment plan`
        : `${client.companyName} — milestone plan`);
  const reminderDaysBefore = intArray(data.reminderDaysBefore, settings.reminderDaysBefore);
  const gracePeriodDays = Math.max(0, Math.round(numberOr(data.gracePeriodDays, 3)));
  const dueDays = Math.min(365, Math.max(0, Math.round(numberOr(data.dueDays, settings.defaultDueDays))));

  const plan = await prisma.$transaction(async (tx) => {
    const baseData = {
      id: newId('plan'),
      name,
      type,
      clientId,
      brandId: brandRef?.id,
      leadId: lead?.id,
      proposalId: proposal?.id,
      packageId: pkg?.id,
      currency,
      startDate,
      endDate,
      gracePeriodDays,
      reminderDaysBefore,
      notes: cleanText(data.notes),
      ownerId: owner.id,
      createdById: user.id,
    };

    if (type === 'RECURRING') {
      const amount = round2(numberOr(data.totalValue, 0));
      if (amount <= 0) throw new ApiError(400, 'Recurring billing amount must be greater than zero.');
      const interval: BillingInterval = INTERVALS.includes(data.interval as BillingInterval)
        ? (data.interval as BillingInterval)
        : 'MONTHLY';
      const autoRenew = data.autoRenew === undefined ? !endDate : Boolean(data.autoRenew);
      const activate = data.activate !== false;
      const firstCycleEnd = addUtcDays(addMonthsUtc(startDate, intervalMonths(interval)), -1);

      const created = await tx.billingPlan.create({
        data: {
          ...baseData,
          status: activate ? 'ACTIVE' : 'DRAFT',
          totalValue: amount,
          interval,
          autoRenew,
          billingDay: Math.min(31, Math.max(1, Math.round(numberOr(data.billingDay, startDate.getUTCDate())))),
          nextInvoiceAt: activate ? startDate : null,
        },
      });

      if (activate) {
        const issueDate = startDate;
        const dueDate = addUtcDays(issueDate, dueDays);
        await createInvoiceRecord(tx, {
          invoiceNumber: await nextInvoiceNumber(tx, settings, now, brandRef),
          client,
          brandId: brandRef?.id,
          leadId: lead?.id,
          proposalId: proposal?.id,
          planId: created.id,
          title: `${name} — ${periodLabel(issueDate, addMonthsUtc(issueDate, intervalMonths(interval)))}`,
          description: `Recurring billing cycle 1 for ${name}`,
          items: [
            {
              description: `${name} (${periodLabel(issueDate, addMonthsUtc(issueDate, intervalMonths(interval)))})`,
              quantity: 1,
              unitPrice: amount,
              amount,
            },
          ],
          subtotal: amount,
          discount: 0,
          tax: 0,
          taxRate: 0,
          total: amount,
          currency,
          status: 'SCHEDULED',
          issueDate,
          dueDate,
          periodStart: issueDate,
          periodEnd: firstCycleEnd,
          cycle: 1,
          notes: created.notes,
          terms: settings.defaultTerms,
          createdById: user.id,
        });

        const next = computeNextRecurringDate(startDate, {
          startDate,
          interval,
          endDate,
          autoRenew,
        });
        await tx.billingPlan.update({ where: { id: created.id }, data: { nextInvoiceAt: next } });
        created.nextInvoiceAt = next;
      }

      await afterPlanCreated(tx, created, user, leadId);
      return created;
    }

    // INSTALLMENTS & MILESTONE plans are activated immediately with their schedule.
    if (data.activate === false) {
      throw new ApiError(400, 'Installment and milestone plans are activated on creation.');
    }
    const { lines, totalValue } = buildScheduleLines(
      type === 'INSTALLMENTS' ? data.installments : data.milestones,
      data.totalValue,
      type === 'INSTALLMENTS' ? 'installment' : 'milestone'
    );

    const created = await tx.billingPlan.create({
      data: {
        ...baseData,
        status: 'ACTIVE',
        totalValue,
        interval: 'ONE_TIME',
        autoRenew: false,
        nextInvoiceAt: null,
      },
    });

    if (type === 'INSTALLMENTS') {
      let index = 0;
      for (const line of lines) {
        index += 1;
        const amount = round2(line.amount || 0);
        const dueDate = line.dueDate;
        const earliestIssue = addUtcDays(dueDate, -7);
        const issueDate = startDate > earliestIssue ? (startDate > dueDate ? dueDate : startDate) : earliestIssue;
        const description = line.title;
        await createInvoiceRecord(tx, {
          invoiceNumber: await nextInvoiceNumber(tx, settings, now, brandRef),
          client,
          brandId: brandRef?.id,
          leadId: lead?.id,
          proposalId: proposal?.id,
          planId: created.id,
          title: `${name} — ${line.title}`,
          description: line.description || `Installment ${index} of ${lines.length}`,
          items: [{ description, quantity: 1, unitPrice: amount, amount }],
          subtotal: amount,
          discount: 0,
          tax: 0,
          taxRate: 0,
          total: amount,
          currency,
          status: 'SCHEDULED',
          issueDate,
          dueDate,
          cycle: index,
          notes: created.notes,
          terms: settings.defaultTerms,
          createdById: user.id,
        });
      }
    } else {
      let order = 0;
      for (const line of lines) {
        order += 1;
        await tx.milestone.create({
          data: {
            id: newId('ms'),
            planId: created.id,
            title: line.title,
            description: line.description || '',
            amount: round2(line.amount || 0),
            dueDate: line.dueDate,
            order,
            status: 'PENDING',
          },
        });
      }
    }

    await afterPlanCreated(tx, created, user, leadId);
    return created;
  });

  return toClient<BillingPlan>(plan);
}

async function afterPlanCreated(
  tx: Prisma.TransactionClient,
  plan: { id: string; name: string; ownerId: string; leadId?: string | null; clientId: string; totalValue: number; currency: string; type: BillingType },
  user: CrmUser,
  leadId?: string
) {
  await recordAudit(tx, user, 'CREATE_BILLING_PLAN', 'BILLING_PLAN', plan.id, '', plan.name);
  if (leadId) {
    await addActivity(
      tx,
      leadId,
      user.id,
      'NOTE',
      `Billing plan "${plan.name}" created (${plan.type}, ${plan.totalValue.toLocaleString()} ${plan.currency}).`
    );
  }
  if (plan.ownerId !== user.id) {
    await addNotification(
      tx,
      plan.ownerId,
      'BILLING_PLAN_ACTIVATED',
      'Billing Plan Activated',
      `Billing plan "${plan.name}" has been created and is active.`,
      plan.leadId || undefined,
      { entityType: 'BILLING_PLAN', entityId: plan.id, actionUrl: `/billing/plans/${plan.id}` }
    );
  }
}

interface CreateInvoiceRecordInput {
  invoiceNumber: string;
  client: Pick<Client, 'id'>;
  brandId?: string | null;
  leadId?: string;
  proposalId?: string;
  planId?: string;
  milestoneId?: string;
  title: string;
  description?: string;
  items: InvoiceLineItem[];
  subtotal: number;
  discount: number;
  tax: number;
  taxRate: number;
  total: number;
  currency: string;
  status: InvoiceStatus;
  issueDate: Date;
  dueDate: Date;
  periodStart?: Date;
  periodEnd?: Date;
  cycle?: number;
  notes?: string;
  terms?: string;
  createdById: string;
}

async function createInvoiceRecord(tx: Prisma.TransactionClient, input: CreateInvoiceRecordInput) {
  const invoice = await tx.invoice.create({
    data: {
      id: newId('inv'),
      invoiceNumber: input.invoiceNumber,
      clientId: input.client.id,
      brandId: input.brandId || undefined,
      leadId: input.leadId,
      proposalId: input.proposalId,
      planId: input.planId,
      milestoneId: input.milestoneId,
      title: input.title,
      description: input.description || '',
      items: input.items,
      subtotal: input.subtotal,
      discount: input.discount,
      tax: input.tax,
      taxRate: input.taxRate,
      total: input.total,
      amountPaid: 0,
      currency: input.currency,
      status: input.status,
      issueDate: input.issueDate,
      dueDate: input.dueDate,
      periodStart: input.periodStart,
      periodEnd: input.periodEnd,
      cycle: input.cycle,
      notes: input.notes || '',
      terms: input.terms || '',
      publicToken: publicToken(),
      createdById: input.createdById,
    },
  });
  return invoice;
}

export async function updateBillingPlanStatus(
  user: CrmUser,
  planId: string,
  action: unknown
): Promise<BillingPlan> {
  if (!hasPermission(user.role, 'billing:manage')) {
    throw new ApiError(403, 'Your role cannot manage billing plans.');
  }
  const plan = await prisma.billingPlan.findUnique({ where: { id: planId } });
  if (!plan) throw new ApiError(404, 'Billing plan not found.');
  const settings = await ensureInvoiceSettings();
  const planBrand = plan.brandId ? await prisma.brand.findUnique({ where: { id: plan.brandId } }) : null;
  const now = new Date();

  const updated = await prisma.$transaction(async (tx) => {
    if (action === 'activate') {
      if (plan.status !== 'DRAFT') throw new ApiError(400, 'Only draft plans can be activated.');
      if (plan.type !== 'RECURRING') throw new ApiError(400, 'Only recurring draft plans can be activated here.');
      const interval = plan.interval || 'MONTHLY';
      const months = intervalMonths(interval);
      const firstCycleEnd = addUtcDays(addMonthsUtc(plan.startDate, months), -1);
      const existingInvoices = await tx.invoice.count({ where: { planId: plan.id } });
      if (existingInvoices === 0) {
        const issueDate = plan.startDate;
        const dueDate = addUtcDays(issueDate, settings.defaultDueDays);
        await createInvoiceRecord(tx, {
          invoiceNumber: await nextInvoiceNumber(tx, settings, now, planBrand),
          client: { id: plan.clientId },
          brandId: plan.brandId || planBrand?.id,
          leadId: plan.leadId || undefined,
          proposalId: plan.proposalId || undefined,
          planId: plan.id,
          title: `${plan.name} — ${periodLabel(issueDate, addMonthsUtc(issueDate, months))}`,
          description: 'Recurring billing cycle 1',
          items: [
            {
              description: `${plan.name} (${periodLabel(issueDate, addMonthsUtc(issueDate, months))})`,
              quantity: 1,
              unitPrice: plan.totalValue,
              amount: plan.totalValue,
            },
          ],
          subtotal: plan.totalValue,
          discount: 0,
          tax: 0,
          taxRate: 0,
          total: plan.totalValue,
          currency: plan.currency,
          status: 'SCHEDULED',
          issueDate,
          dueDate,
          periodStart: issueDate,
          periodEnd: firstCycleEnd,
          cycle: 1,
          notes: plan.notes,
          terms: settings.defaultTerms,
          createdById: user.id,
        });
      }
      const next = computeNextRecurringDate(plan.startDate, {
        startDate: plan.startDate,
        interval,
        endDate: plan.endDate,
        autoRenew: plan.autoRenew,
      });
      const result = await tx.billingPlan.update({
        where: { id: plan.id },
        data: { status: 'ACTIVE', nextInvoiceAt: next },
      });
      await recordAudit(tx, user, 'ACTIVATE_BILLING_PLAN', 'BILLING_PLAN', plan.id, plan.status, 'ACTIVE');
      await notifyPlanStakeholders(tx, result, user, 'BILLING_PLAN_ACTIVATED', 'Billing Plan Activated', `Billing plan "${plan.name}" is now active.`);
      return result;
    }

    if (action === 'pause') {
      if (plan.status !== 'ACTIVE') throw new ApiError(400, 'Only active plans can be paused.');
      const result = await tx.billingPlan.update({ where: { id: plan.id }, data: { status: 'PAUSED' } });
      await recordAudit(tx, user, 'PAUSE_BILLING_PLAN', 'BILLING_PLAN', plan.id, plan.status, 'PAUSED');
      await notifyPlanStakeholders(tx, result, user, 'BILLING_PLAN_PAUSED', 'Billing Plan Paused', `Billing plan "${plan.name}" has been paused.`);
      return result;
    }

    if (action === 'resume') {
      if (plan.status !== 'PAUSED') throw new ApiError(400, 'Only paused plans can be resumed.');
      const result = await tx.billingPlan.update({ where: { id: plan.id }, data: { status: 'ACTIVE' } });
      await recordAudit(tx, user, 'RESUME_BILLING_PLAN', 'BILLING_PLAN', plan.id, plan.status, 'ACTIVE');
      await notifyPlanStakeholders(tx, result, user, 'BILLING_PLAN_ACTIVATED', 'Billing Plan Resumed', `Billing plan "${plan.name}" has been resumed.`);
      return result;
    }

    if (action === 'cancel' || action === 'complete') {
      if (!['ACTIVE', 'PAUSED', 'DRAFT'].includes(plan.status)) {
        throw new ApiError(400, `A ${plan.status.toLowerCase()} plan cannot be ${action === 'cancel' ? 'cancelled' : 'completed'}.`);
      }
      const nextStatus: BillingStatus = action === 'cancel' ? 'CANCELLED' : 'COMPLETED';
      const result = await tx.billingPlan.update({
        where: { id: plan.id },
        data: { status: nextStatus, nextInvoiceAt: null },
      });
      // Future scheduled invoices are voided; issued/paid invoices stay untouched.
      await tx.invoice.updateMany({
        where: { planId: plan.id, status: 'SCHEDULED' },
        data: { status: 'VOID', voidedAt: now },
      });
      if (action === 'complete') {
        await tx.milestone.updateMany({
          where: { planId: plan.id, status: { in: ['PENDING', 'IN_PROGRESS'] } },
          data: { status: 'CANCELLED' },
        });
      }
      await recordAudit(
        tx,
        user,
        action === 'cancel' ? 'CANCEL_BILLING_PLAN' : 'COMPLETE_BILLING_PLAN',
        'BILLING_PLAN',
        plan.id,
        plan.status,
        nextStatus
      );
      await notifyPlanStakeholders(
        tx,
        result,
        user,
        action === 'cancel' ? 'BILLING_PLAN_CANCELLED' : 'BILLING_PLAN_COMPLETED',
        action === 'cancel' ? 'Billing Plan Cancelled' : 'Billing Plan Completed',
        `Billing plan "${plan.name}" has been ${action === 'cancel' ? 'cancelled' : 'completed'}.`
      );
      return result;
    }

    throw new ApiError(400, 'Unknown billing plan action.');
  });

  return toClient<BillingPlan>(updated);
}

async function notifyPlanStakeholders(
  tx: Prisma.TransactionClient,
  plan: { id: string; name: string; ownerId: string; createdById: string; leadId?: string | null },
  actor: CrmUser,
  type: Parameters<typeof addNotification>[2],
  title: string,
  message: string
) {
  const recipients = new Set<string>([plan.ownerId, plan.createdById]);
  recipients.delete(actor.id);
  for (const userId of recipients) {
    await addNotification(tx, userId, type, title, message, plan.leadId || undefined, {
      entityType: 'BILLING_PLAN',
      entityId: plan.id,
      actionUrl: `/billing/plans/${plan.id}`,
    });
  }
}

// ---------------------------------------------------------------------------
// Milestones
// ---------------------------------------------------------------------------

async function ensureMilestoneInvoice(
  tx: Prisma.TransactionClient,
  plan: { id: string; name: string; clientId: string; brandId?: string | null; leadId?: string | null; proposalId?: string | null; currency: string; ownerId: string; createdById: string; notes: string },
  milestone: { id: string; title: string; description: string; amount: number; dueDate: Date },
  settings: Awaited<ReturnType<typeof ensureInvoiceSettings>>,
  userId: string,
  now: Date,
  brand?: { id: string; invoicePrefix: string } | null
) {
  const existing = await tx.invoice.findFirst({
    where: { milestoneId: milestone.id, status: { not: 'VOID' } },
  });
  if (existing) return { invoice: existing, created: false };

  const invoice = await createInvoiceRecord(tx, {
    invoiceNumber: await nextInvoiceNumber(tx, settings, now, brand),
    client: { id: plan.clientId },
    brandId: plan.brandId || brand?.id,
    leadId: plan.leadId || undefined,
    proposalId: plan.proposalId || undefined,
    planId: plan.id,
    milestoneId: milestone.id,
    title: `${plan.name} — ${milestone.title}`,
    description: milestone.description || `Milestone invoice for ${milestone.title}`,
    items: [{ description: milestone.title, quantity: 1, unitPrice: milestone.amount, amount: milestone.amount }],
    subtotal: milestone.amount,
    discount: 0,
    tax: 0,
    taxRate: 0,
    total: milestone.amount,
    currency: plan.currency,
    status: 'SCHEDULED',
    issueDate: now,
    dueDate: addUtcDays(now, settings.defaultDueDays),
    notes: plan.notes,
    terms: settings.defaultTerms,
    createdById: userId,
  });
  return { invoice, created: true };
}

export async function updateMilestoneStatus(
  user: CrmUser,
  milestoneId: string,
  action: unknown
): Promise<{ milestone: Milestone; invoice?: Invoice }> {
  if (!hasPermission(user.role, 'billing:manage')) {
    throw new ApiError(403, 'Your role cannot manage milestones.');
  }
  const milestone = await prisma.milestone.findUnique({ where: { id: milestoneId } });
  if (!milestone) throw new ApiError(404, 'Milestone not found.');
  const plan = await prisma.billingPlan.findUnique({ where: { id: milestone.planId } });
  if (!plan) throw new ApiError(404, 'Billing plan not found.');
  const settings = await ensureInvoiceSettings();
  const milestoneBrand = plan.brandId ? await prisma.brand.findUnique({ where: { id: plan.brandId } }) : null;
  const now = new Date();

  const result = await prisma.$transaction(async (tx) => {
    let nextStatus: MilestoneStatus | null = null;
    const data: Record<string, unknown> = {};

    if (action === 'start') {
      if (milestone.status !== 'PENDING') throw new ApiError(400, 'Only pending milestones can be started.');
      nextStatus = 'IN_PROGRESS';
    } else if (action === 'complete') {
      if (!['PENDING', 'IN_PROGRESS'].includes(milestone.status)) {
        throw new ApiError(400, 'Only pending or in-progress milestones can be completed.');
      }
      nextStatus = 'COMPLETED';
      data.completedAt = now;
    } else if (action === 'approve') {
      if (milestone.status !== 'COMPLETED') throw new ApiError(400, 'Only completed milestones can be approved.');
      nextStatus = 'APPROVED';
      data.approvedAt = now;
    } else if (action === 'reopen') {
      if (milestone.status !== 'COMPLETED') throw new ApiError(400, 'Only completed milestones can be reopened.');
      nextStatus = 'IN_PROGRESS';
    } else if (action !== 'invoice') {
      throw new ApiError(400, 'Unknown milestone action.');
    }

    if (nextStatus) data.status = nextStatus;
    const updated = nextStatus
      ? await tx.milestone.update({ where: { id: milestone.id }, data })
      : milestone;

    let invoice: PrismaInvoice | undefined;
    if (nextStatus === 'COMPLETED' || nextStatus === 'APPROVED' || action === 'invoice') {
      const check = await ensureMilestoneInvoice(tx, plan, milestone, settings, user.id, now, milestoneBrand);
      if (action === 'invoice' && !check.created) {
        throw new ApiError(400, 'An active invoice already exists for this milestone.');
      }
      invoice = check.invoice;
    }

    await recordAudit(tx, user, 'UPDATE_MILESTONE', 'MILESTONE', milestone.id, milestone.status, nextStatus || milestone.status);

    const recipients = new Set<string>([plan.ownerId, plan.createdById]);
    recipients.delete(user.id);

    if (nextStatus === 'COMPLETED') {
      for (const userId of recipients) {
        await addNotification(
          tx,
          userId,
          'MILESTONE_COMPLETED',
          'Milestone Completed',
          `Milestone "${milestone.title}" for "${plan.name}" is complete and awaiting approval.`,
          plan.leadId || undefined,
          { entityType: 'MILESTONE', entityId: milestone.id, actionUrl: `/billing/plans/${plan.id}` }
        );
      }
    }
    if (nextStatus === 'APPROVED') {
      for (const userId of recipients) {
        await addNotification(
          tx,
          userId,
          'MILESTONE_APPROVED',
          'Milestone Approved',
          `Milestone "${milestone.title}" was approved. Invoice ${invoice?.invoiceNumber || ''} is scheduled.`,
          plan.leadId || undefined,
          { entityType: 'INVOICE', entityId: invoice?.id, actionUrl: invoice ? `/billing/invoices/${invoice.id}` : `/billing/plans/${plan.id}` }
        );
        if (invoice) {
          await addNotification(
            tx,
            userId,
            'INVOICE_CREATED',
            'Milestone Invoice Created',
            `Invoice ${invoice.invoiceNumber} for ${invoice.total.toLocaleString()} ${invoice.currency} was generated for milestone "${milestone.title}".`,
            plan.leadId || undefined,
            { entityType: 'INVOICE', entityId: invoice.id, actionUrl: `/billing/invoices/${invoice.id}` }
          );
        }
      }
    }

    return { milestone: updated, invoice };
  });

  return toClient(result);
}

// ---------------------------------------------------------------------------
// Invoices: manual creation, proposal conversion, edit, send, void
// ---------------------------------------------------------------------------

export async function createInvoice(user: CrmUser, data: Record<string, unknown>): Promise<Invoice> {
  if (!hasPermission(user.role, 'invoices:manage')) {
    throw new ApiError(403, 'Your role cannot create invoices.');
  }
  const settings = await ensureInvoiceSettings();
  const now = new Date();

  if (typeof data.fromProposalId === 'string' && data.fromProposalId) {
    const proposal = await prisma.proposal.findUnique({ where: { id: data.fromProposalId } });
    if (!proposal) throw new ApiError(404, 'Proposal not found.');
    const proposalBrand = await resolveDefaultBrand(proposal.brandId);
    const invoice = await prisma.$transaction(async (tx) => {
      const created = await createInvoiceRecord(tx, {
        invoiceNumber: await nextInvoiceNumber(tx, settings, now, proposalBrand),
        client: { id: proposal.clientId },
        brandId: proposalBrand?.id,
        leadId: proposal.leadId,
        proposalId: proposal.id,
        title: `${proposal.title} (${proposal.proposalNumber})`,
        description: proposal.projectOverview,
        items: [
          {
            description: proposal.title,
            quantity: 1,
            unitPrice: round2(proposal.subtotal),
            amount: round2(proposal.subtotal),
          },
        ],
        subtotal: round2(proposal.subtotal),
        discount: round2(proposal.discount),
        tax: round2(proposal.tax),
        taxRate: proposal.subtotal - proposal.discount > 0 ? round2((proposal.tax / (proposal.subtotal - proposal.discount)) * 100) : 0,
        total: round2(proposal.total),
        currency: proposal.currency || settings.defaultCurrency,
        status: 'DRAFT',
        issueDate: parseDate(data.issueDate, 'Issue date', now),
        dueDate: parseDate(data.dueDate, 'Due date', addUtcDays(now, settings.defaultDueDays)),
        notes: cleanText(data.notes, `Generated from proposal ${proposal.proposalNumber}.`),
        terms: proposal.terms || settings.defaultTerms,
        createdById: user.id,
      });
      await recordAudit(tx, user, 'CREATE_INVOICE', 'INVOICE', created.id, '', created.invoiceNumber);
      await addNotification(
        tx,
        user.id,
        'INVOICE_CREATED',
        'Invoice Draft Created',
        `Invoice ${created.invoiceNumber} was created from proposal ${proposal.proposalNumber}.`,
        proposal.leadId,
        { entityType: 'INVOICE', entityId: created.id, actionUrl: `/billing/invoices/${created.id}` }
      );
      return created;
    });
    return toClient<Invoice>(invoice);
  }

  const clientId = cleanText(data.clientId);
  if (!clientId) throw new ApiError(400, 'Client is required.');
  const client = await prisma.client.findUnique({ where: { id: clientId } });
  if (!client) throw new ApiError(404, 'Client not found.');
  const manualBrand = await resolveDefaultBrand(cleanText(data.brandId) || client.brandId || undefined);

  const { items, subtotal } = normalizeLineItems(data.items);
  const totals = computeTotals(subtotal, data.discount, data.taxRate ?? settings.defaultTaxRate);
  const issueDate = parseDate(data.issueDate, 'Issue date', now);
  const dueDate = parseDate(data.dueDate, 'Due date', addUtcDays(issueDate, settings.defaultDueDays));
  if (dueDate < issueDate) throw new ApiError(400, 'Due date cannot be before the issue date.');

  const invoice = await prisma.$transaction(async (tx) => {
    const created = await createInvoiceRecord(tx, {
      invoiceNumber: await nextInvoiceNumber(tx, settings, now, manualBrand),
      client: { id: client.id },
      brandId: manualBrand?.id,
      leadId: cleanText(data.leadId) || undefined,
      proposalId: cleanText(data.proposalId) || undefined,
      planId: cleanText(data.planId) || undefined,
      milestoneId: cleanText(data.milestoneId) || undefined,
      title: cleanText(data.title).trim() || `Invoice for ${client.companyName}`,
      description: cleanText(data.description),
      items,
      subtotal,
      discount: totals.discount,
      tax: totals.tax,
      taxRate: totals.taxRate,
      total: totals.total,
      currency: cleanText(data.currency, settings.defaultCurrency || 'USD'),
      status: 'DRAFT',
      issueDate,
      dueDate,
      notes: cleanText(data.notes),
      terms: cleanText(data.terms, settings.defaultTerms),
      createdById: user.id,
    });
    await recordAudit(tx, user, 'CREATE_INVOICE', 'INVOICE', created.id, '', created.invoiceNumber);
    return created;
  });

  return toClient<Invoice>(invoice);
}

export async function updateInvoiceDraft(
  user: CrmUser,
  invoiceId: string,
  data: Record<string, unknown>
): Promise<Invoice> {
  if (!hasPermission(user.role, 'invoices:manage')) {
    throw new ApiError(403, 'Your role cannot edit invoices.');
  }
  const invoice = await prisma.invoice.findUnique({ where: { id: invoiceId } });
  if (!invoice) throw new ApiError(404, 'Invoice not found.');
  if (invoice.status !== 'DRAFT') throw new ApiError(400, 'Only draft invoices can be edited.');
  const settings = await ensureInvoiceSettings();

  const update: Record<string, unknown> = {};
  if (typeof data.title === 'string') update.title = data.title;
  if (typeof data.description === 'string') update.description = data.description;
  if (typeof data.notes === 'string') update.notes = data.notes;
  if (typeof data.terms === 'string') update.terms = data.terms;
  if (typeof data.currency === 'string' && data.currency) update.currency = data.currency;
  if (typeof data.brandId === 'string' && data.brandId) {
    const brand = await prisma.brand.findUnique({ where: { id: data.brandId } });
    if (!brand) throw new ApiError(400, 'Unknown brand.');
    update.brandId = brand.id;
  }

  let subtotal = invoice.subtotal;
  if (data.items !== undefined) {
    const normalized = normalizeLineItems(data.items);
    subtotal = normalized.subtotal;
    update.items = normalized.items;
    update.subtotal = subtotal;
  }
  const discount = data.discount !== undefined ? data.discount : invoice.discount;
  const taxRate = data.taxRate !== undefined ? data.taxRate : invoice.taxRate || settings.defaultTaxRate;
  const totals = computeTotals(subtotal, discount, taxRate);
  update.discount = totals.discount;
  update.taxRate = totals.taxRate;
  update.tax = totals.tax;
  update.total = totals.total;

  const issueDate = data.issueDate !== undefined ? parseDate(data.issueDate, 'Issue date') : invoice.issueDate;
  const dueDate = data.dueDate !== undefined ? parseDate(data.dueDate, 'Due date') : invoice.dueDate;
  if (dueDate < issueDate) throw new ApiError(400, 'Due date cannot be before the issue date.');
  update.issueDate = issueDate;
  update.dueDate = dueDate;

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.invoice.update({ where: { id: invoiceId }, data: update });
    await recordAudit(tx, user, 'UPDATE_INVOICE', 'INVOICE', invoiceId);
    return result;
  });
  return toClient<Invoice>(updated);
}

async function effectiveReminderDays(invoice: { planId?: string | null }, before: number[]): Promise<number[]> {
  if (!invoice.planId) return before;
  const plan = await prisma.billingPlan.findUnique({ where: { id: invoice.planId } });
  return plan?.reminderDaysBefore?.length ? plan.reminderDaysBefore : before;
}

export async function deliverInvoiceEmail(
  invoice: Invoice,
  kind: InvoiceEmailKind,
  opts: { idempotencyKey?: string; daysOffset?: number; payment?: Payment } = {}
): Promise<SendEmailResult> {
  const [clientRow, settings, brandRow] = await Promise.all([
    prisma.client.findUnique({ where: { id: invoice.clientId } }),
    ensureInvoiceSettings(),
    invoice.brandId ? prisma.brand.findUnique({ where: { id: invoice.brandId } }) : Promise.resolve(null),
  ]);
  if (!clientRow) return { status: 'FAILED', error: 'Client not found for invoice.' };
  return sendInvoiceNotificationEmail({
    kind,
    invoice,
    client: toClient<Client>(clientRow),
    settings: effectiveInvoiceSettings(toClient<InvoiceSettings>(settings), toClient<Brand>(brandRow)),
    payment: opts.payment,
    daysOffset: opts.daysOffset,
    idempotencyKey: opts.idempotencyKey,
  });
}

export async function sendInvoice(
  user: CrmUser,
  invoiceId: string,
  opts: { manual?: boolean } = {}
): Promise<{ invoice: Invoice; email: SendEmailResult }> {
  if (!hasPermission(user.role, 'invoices:send')) {
    throw new ApiError(403, 'Your role cannot send invoices.');
  }
  const invoice = await prisma.invoice.findUnique({ where: { id: invoiceId } });
  if (!invoice) throw new ApiError(404, 'Invoice not found.');
  if (invoice.status === 'VOID' || invoice.status === 'PAID') {
    throw new ApiError(400, `A ${invoice.status.toLowerCase()} invoice cannot be sent.`);
  }
  const now = new Date();
  const wasDraftOrScheduled = invoice.status === 'DRAFT' || invoice.status === 'SCHEDULED';
  let updated = invoice;

  if (wasDraftOrScheduled) {
    const settings = await ensureInvoiceSettings();
    updated = await prisma.$transaction(async (tx) => {
      const result = await tx.invoice.update({
        where: { id: invoiceId },
        data: {
          status: 'SENT',
          sentAt: now,
          terms: invoice.terms || settings.defaultTerms,
        },
      });
      await recordAudit(tx, user, 'ISSUE_INVOICE', 'INVOICE', invoiceId, invoice.status, 'SENT');
      if (result.createdById !== user.id) {
        await addNotification(
          tx,
          result.createdById,
          'INVOICE_ISSUED',
          'Invoice Issued',
          `Invoice ${result.invoiceNumber} was issued to the client.`,
          result.leadId || undefined,
          { entityType: 'INVOICE', entityId: result.id, actionUrl: `/billing/invoices/${result.id}` }
        );
      }
      return result;
    });
  }

  const invoiceClient = toClient<Invoice>(updated);
  const kind: InvoiceEmailKind = wasDraftOrScheduled
    ? 'invoice'
    : updated.status === 'OVERDUE' || new Date(updated.dueDate) < startOfUtcDay()
      ? 'overdue'
      : 'reminder';
  const idempotencyKey = opts.manual
    ? `invoice:${invoiceId}:manual:${Date.now()}`
    : wasDraftOrScheduled
      ? `invoice:${invoiceId}:issued`
      : undefined;
  const email = await deliverInvoiceEmail(invoiceClient, kind, { idempotencyKey });
  return { invoice: invoiceClient, email };
}

export async function voidInvoice(user: CrmUser, invoiceId: string, reason?: string): Promise<Invoice> {
  if (!hasPermission(user.role, 'invoices:manage')) {
    throw new ApiError(403, 'Your role cannot void invoices.');
  }
  const invoice = await prisma.invoice.findUnique({ where: { id: invoiceId } });
  if (!invoice) throw new ApiError(404, 'Invoice not found.');
  if (invoice.status === 'VOID') throw new ApiError(400, 'Invoice is already void.');
  if (invoice.status === 'PAID' || invoice.amountPaid > 0) {
    throw new ApiError(400, 'Invoices with recorded payments cannot be voided.');
  }
  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.invoice.update({
      where: { id: invoiceId },
      data: {
        status: 'VOID',
        voidedAt: new Date(),
        notes: reason ? `${invoice.notes ? `${invoice.notes}\n` : ''}Void reason: ${reason}` : invoice.notes,
      },
    });
    await recordAudit(tx, user, 'VOID_INVOICE', 'INVOICE', invoiceId, invoice.status, 'VOID');
    return result;
  });
  return toClient<Invoice>(updated);
}

// ---------------------------------------------------------------------------
// Payments
// ---------------------------------------------------------------------------

export async function recordPayment(
  user: CrmUser,
  invoiceId: string,
  data: Record<string, unknown>
): Promise<{ invoice: Invoice; payment: Payment; email?: SendEmailResult }> {
  if (!hasPermission(user.role, 'payments:record')) {
    throw new ApiError(403, 'Your role cannot record payments.');
  }
  const invoice = await prisma.invoice.findUnique({ where: { id: invoiceId } });
  if (!invoice) throw new ApiError(404, 'Invoice not found.');
  if (invoice.status === 'VOID') throw new ApiError(400, 'Void invoices cannot receive payments.');
  if (invoice.status === 'DRAFT' || invoice.status === 'SCHEDULED') {
    throw new ApiError(400, 'Issue the invoice before recording a payment.');
  }
  const balance = round2(invoice.total - invoice.amountPaid);
  const amount = round2(numberOr(data.amount, 0));
  if (amount <= 0) throw new ApiError(400, 'Payment amount must be greater than zero.');
  if (amount > balance + 0.005) {
    throw new ApiError(400, `Payment exceeds the outstanding balance (${balance.toFixed(2)}).`);
  }
  const method: PaymentMethod = PAYMENT_METHODS.includes(data.method as PaymentMethod)
    ? (data.method as PaymentMethod)
    : 'BANK_TRANSFER';
  const paidAt = parseDate(data.paidAt, 'Payment date', new Date());
  const now = new Date();

  const result = await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.create({
      data: {
        id: newId('pay'),
        invoiceId,
        clientId: invoice.clientId,
        amount,
        currency: invoice.currency,
        paidAt,
        method,
        reference: cleanText(data.reference),
        notes: cleanText(data.notes),
        recordedById: user.id,
        createdAt: now,
      },
    });

    const newPaid = round2(invoice.amountPaid + amount);
    const newStatus: InvoiceStatus = newPaid >= invoice.total - 0.005 ? 'PAID' : 'PARTIALLY_PAID';
    const updatedInvoice = await tx.invoice.update({
      where: { id: invoiceId },
      data: {
        amountPaid: newPaid,
        status: newStatus,
        paidAt: newStatus === 'PAID' ? paidAt : invoice.paidAt,
      },
    });

    await recordAudit(tx, user, 'RECORD_PAYMENT', 'PAYMENT', payment.id, '', `${amount} ${invoice.currency} for ${invoice.invoiceNumber}`);

    const recipients = new Set<string>([invoice.createdById]);
    if (invoice.planId) {
      const plan = await tx.billingPlan.findUnique({ where: { id: invoice.planId } });
      if (plan) {
        recipients.add(plan.ownerId);
        recipients.add(plan.createdById);
      }
    }
    recipients.delete(user.id);
    for (const recipientId of recipients) {
      await addNotification(
        tx,
        recipientId,
        'PAYMENT_RECEIVED',
        newStatus === 'PAID' ? 'Invoice Paid' : 'Partial Payment Received',
        `Payment of ${amount.toLocaleString()} ${invoice.currency} recorded for invoice ${invoice.invoiceNumber}. Outstanding balance: ${Math.max(0, round2(updatedInvoice.total - newPaid)).toLocaleString()} ${invoice.currency}.`,
        invoice.leadId || undefined,
        { entityType: 'INVOICE', entityId: invoiceId, actionUrl: `/billing/invoices/${invoiceId}` }
      );
    }

    return { payment, invoice: updatedInvoice };
  });

  const payment = toClient<Payment>(result.payment);
  const updatedInvoice = toClient<Invoice>(result.invoice);
  const email = await deliverInvoiceEmail(updatedInvoice, 'receipt', {
    idempotencyKey: `invoice:${invoiceId}:receipt:${payment.id}`,
    payment,
  }).catch((err) => {
    console.error('[billing] receipt email failed:', err);
    return { status: 'FAILED' as const, error: String(err) };
  });

  return { invoice: updatedInvoice, payment, email };
}

// ---------------------------------------------------------------------------
// Public invoice view
// ---------------------------------------------------------------------------

export async function getPublicInvoiceByToken(token: string) {
  if (!token) return null;
  const invoice = await prisma.invoice.findUnique({ where: { publicToken: token } });
  if (!invoice) return null;
  if (invoice.status === 'DRAFT' || invoice.status === 'VOID') return null;
  const [clientRow, settings, brandRow] = await Promise.all([
    // Only expose fields that are printed on the invoice; never internal notes/contacts.
    prisma.client.findUnique({
      where: { id: invoice.clientId },
      select: {
        id: true,
        name: true,
        companyName: true,
        city: true,
        email: true,
        phone: true,
        billingEmail: true,
        billingAddress: true,
        taxId: true,
      },
    }),
    ensureInvoiceSettings(),
    invoice.brandId ? prisma.brand.findUnique({ where: { id: invoice.brandId } }) : Promise.resolve(null),
  ]);
  if (!clientRow) return null;
  if (!invoice.viewedAt) {
    await prisma.invoice.update({ where: { id: invoice.id }, data: { viewedAt: new Date() } });
  }
  const identity = effectiveInvoiceSettings(
    toClient<InvoiceSettings>(settings),
    toClient<Brand>(brandRow)
  );
  return {
    invoice: toClient<Invoice>(invoice),
    client: clientRow as unknown as Client,
    settings: {
      id: 'default',
      companyName: identity.companyName,
      companyAddress: identity.companyAddress,
      companyEmail: identity.companyEmail,
      companyPhone: identity.companyPhone,
      taxId: identity.taxId,
      bankDetails: identity.bankDetails,
      defaultCurrency: invoice.currency,
      defaultTaxRate: 0,
      defaultTerms: identity.defaultTerms,
      defaultDueDays: 15,
      invoicePrefix: identity.invoicePrefix,
      footerNote: identity.footerNote,
      reminderDaysBefore: [],
      reminderDaysAfter: [],
    } as InvoiceSettings,
  };
}

// ---------------------------------------------------------------------------
// Billing sweep (called by node-cron / cron endpoint / admin button)
// ---------------------------------------------------------------------------

export interface BillingSweepSummary {
  recurringInvoices: number;
  issued: number;
  overdue: number;
  reminders: number;
  followUpsDue: number;
  followUpsOverdue: number;
  milestonesOverdue: number;
}

export async function runBillingSweep(): Promise<BillingSweepSummary> {
  const now = new Date();
  const today = startOfUtcDay(now);
  const settings = await ensureInvoiceSettings();
  const summary: BillingSweepSummary = {
    recurringInvoices: 0,
    issued: 0,
    overdue: 0,
    reminders: 0,
    followUpsDue: 0,
    followUpsOverdue: 0,
    milestonesOverdue: 0,
  };

  // 1. Generate recurring invoices that are due.
  const duePlans = await prisma.billingPlan.findMany({
    where: { type: 'RECURRING', status: 'ACTIVE', nextInvoiceAt: { lte: now } },
  });
  for (const plan of duePlans) {
    const planBrand = plan.brandId ? await prisma.brand.findUnique({ where: { id: plan.brandId } }) : null;
    await prisma.$transaction(async (tx) => {
      let cursor = plan.nextInvoiceAt;
      let guard = 0;
      const months = intervalMonths(plan.interval);
      while (cursor && cursor <= now && guard < 24) {
        guard += 1;
        const cycle = await tx.invoice.count({ where: { planId: plan.id } }) + 1;
        const periodEndExclusive = addMonthsUtc(cursor, months);
        const issueDate = cursor;
        const dueDate = addUtcDays(issueDate, settings.defaultDueDays);
        const label = periodLabel(issueDate, periodEndExclusive);
        await createInvoiceRecord(tx, {
          invoiceNumber: await nextInvoiceNumber(tx, settings, now, planBrand),
          client: { id: plan.clientId },
          brandId: plan.brandId || planBrand?.id,
          leadId: plan.leadId || undefined,
          proposalId: plan.proposalId || undefined,
          planId: plan.id,
          title: `${plan.name} — ${label}`,
          description: `Recurring billing cycle ${cycle}`,
          items: [{ description: `${plan.name} (${label})`, quantity: 1, unitPrice: plan.totalValue, amount: plan.totalValue }],
          subtotal: plan.totalValue,
          discount: 0,
          tax: 0,
          taxRate: 0,
          total: plan.totalValue,
          currency: plan.currency,
          status: 'SCHEDULED',
          issueDate,
          dueDate,
          periodStart: issueDate,
          periodEnd: addUtcDays(periodEndExclusive, -1),
          cycle,
          notes: plan.notes,
          terms: settings.defaultTerms,
          createdById: plan.createdById,
        });
        summary.recurringInvoices += 1;

        const next = computeNextRecurringDate(cursor, {
          startDate: plan.startDate,
          interval: plan.interval,
          endDate: plan.endDate,
          autoRenew: plan.autoRenew,
        });
        await tx.billingPlan.update({ where: { id: plan.id }, data: { nextInvoiceAt: next } });
        cursor = next;
      }
    });
  }

  // 2. Issue scheduled invoices whose issue date has arrived.
  const toIssue = await prisma.invoice.findMany({ where: { status: 'SCHEDULED', issueDate: { lte: now } } });
  for (const invoice of toIssue) {
    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.invoice.update({
        where: { id: invoice.id },
        data: { status: 'SENT', sentAt: now },
      });
      const recipients = await invoiceStakeholderIds(tx, invoice);
      for (const userId of recipients) {
        await addNotification(
          tx,
          userId,
          'INVOICE_ISSUED',
          'Invoice Issued',
          `Invoice ${invoice.invoiceNumber} for ${invoice.total.toLocaleString()} ${invoice.currency} has been issued to the client.`,
          invoice.leadId || undefined,
          { entityType: 'INVOICE', entityId: invoice.id, actionUrl: `/billing/invoices/${invoice.id}` }
        );
      }
      return result;
    });
    summary.issued += 1;
    const email = await deliverInvoiceEmail(toClient<Invoice>(updated), 'invoice', {
      idempotencyKey: `invoice:${invoice.id}:issued`,
    });
    if (email.status === 'SENT') summary.reminders += 1;
  }

  // 3. Mark overdue invoices + notify stakeholders once on transition.
  const sentInvoices = await prisma.invoice.findMany({ where: { status: 'SENT', dueDate: { lt: today } } });
  for (const invoice of sentInvoices) {
    if (invoice.total - invoice.amountPaid <= 0.005) continue;
    await prisma.$transaction(async (tx) => {
      await tx.invoice.update({ where: { id: invoice.id }, data: { status: 'OVERDUE' } });
      const recipients = await invoiceStakeholderIds(tx, invoice);
      for (const userId of recipients) {
        await addNotification(
          tx,
          userId,
          'INVOICE_OVERDUE',
          'Invoice Overdue',
          `Invoice ${invoice.invoiceNumber} for ${(invoice.total - invoice.amountPaid).toLocaleString()} ${invoice.currency} is past due (${invoice.dueDate.toISOString().slice(0, 10)}).`,
          invoice.leadId || undefined,
          { entityType: 'INVOICE', entityId: invoice.id, actionUrl: `/billing/invoices/${invoice.id}` }
        );
      }
    });
    summary.overdue += 1;
  }

  // 4. Email reminders for due/overdue invoices (idempotent per bucket).
  const openInvoices = await prisma.invoice.findMany({
    where: { status: { in: ['SENT', 'PARTIALLY_PAID', 'OVERDUE'] } },
  });
  for (const invoice of openInvoices) {
    if (invoice.total - invoice.amountPaid <= 0.005) continue;
    const beforeDays = await effectiveReminderDays(invoice, settings.reminderDaysBefore);
    const daysUntilDue = diffUtcDays(invoice.dueDate, today); // positive before due, 0 due today, negative after due
    let kind: InvoiceEmailKind | null = null;
    let key: string | null = null;
    let daysOffset = 0;
    let notificationType: 'INVOICE_DUE_SOON' | 'INVOICE_DUE_TODAY' | 'INVOICE_OVERDUE' | null = null;

    if (daysUntilDue > 0 && beforeDays.includes(daysUntilDue)) {
      kind = 'reminder';
      key = `invoice:${invoice.id}:reminder:${daysUntilDue}d`;
      daysOffset = daysUntilDue;
      notificationType = 'INVOICE_DUE_SOON';
    } else if (daysUntilDue === 0) {
      kind = 'reminder';
      key = `invoice:${invoice.id}:due:0d`;
      daysOffset = 0;
      notificationType = 'INVOICE_DUE_TODAY';
    } else if (daysUntilDue < 0) {
      const daysLate = Math.abs(daysUntilDue);
      if (daysLate === 1 || settings.reminderDaysAfter.includes(daysLate)) {
        kind = 'overdue';
        key = `invoice:${invoice.id}:overdue:${daysLate}d`;
        daysOffset = daysLate;
        notificationType = 'INVOICE_OVERDUE';
      }
    }

    if (!kind || !key) continue;
    const email = await deliverInvoiceEmail(toClient<Invoice>(invoice), kind, {
      idempotencyKey: key,
      daysOffset,
    });
    if (email.status === 'SENT') summary.reminders += 1;
    // In-app notifications are created once per reminder bucket even if the
    // email was skipped (e.g. RESEND_API_KEY not configured yet).
    if (notificationType && email.logId && !email.skipped && email.status !== 'FAILED') {
      const recipients = await invoiceStakeholderIds(prisma, invoice);
      for (const userId of recipients) {
        await prisma.notification.create({
          data: {
            id: newId('notif'),
            userId,
            type: notificationType,
            title:
              notificationType === 'INVOICE_DUE_SOON'
                ? `Invoice due in ${daysUntilDue} day${daysUntilDue === 1 ? '' : 's'}`
                : notificationType === 'INVOICE_DUE_TODAY'
                  ? 'Invoice Due Today'
                  : 'Invoice Overdue Reminder',
            message: `Invoice ${invoice.invoiceNumber} has ${Math.max(0, invoice.total - invoice.amountPaid).toLocaleString()} ${invoice.currency} outstanding.`,
            relatedLeadId: invoice.leadId || undefined,
            entityType: 'INVOICE',
            entityId: invoice.id,
            actionUrl: `/billing/invoices/${invoice.id}`,
            status: 'UNREAD',
          },
        });
      }
    }
  }

  // 5. Follow-ups: due today and overdue.
  const tomorrow = addUtcDays(today, 1);
  const followUps = await prisma.followUp.findMany({
    where: { status: { in: ['SCHEDULED', 'DUE'] }, scheduledAt: { lt: tomorrow } },
  });
  for (const followUp of followUps) {
    const fuChannel = await prisma.channelSource.findUnique({ where: { id: followUp.channelId } });
    const channelLabel = fuChannel?.name || 'Follow-up';
    if (followUp.scheduledAt < today) {
      await prisma.$transaction(async (tx) => {
        await tx.followUp.update({ where: { id: followUp.id }, data: { status: 'OVERDUE' } });
        await addNotification(
          tx,
          followUp.assignedToId,
          'OVERDUE_FOLLOW_UP',
          'Follow-up Overdue',
          `${channelLabel} follow-up scheduled for ${followUp.scheduledAt.toISOString().slice(0, 10)} is overdue.`,
          followUp.leadId,
          { entityType: 'LEAD', entityId: followUp.leadId, actionUrl: `/follow-ups` }
        );
      });
      summary.followUpsOverdue += 1;
    } else if (!followUp.reminderSentAt) {
      await prisma.$transaction(async (tx) => {
        await tx.followUp.update({ where: { id: followUp.id }, data: { reminderSentAt: now } });
        await addNotification(
          tx,
          followUp.assignedToId,
          'FOLLOWUP_DUE',
          'Follow-up Due Today',
          `${channelLabel} follow-up for lead ${followUp.leadId} is due today.`,
          followUp.leadId,
          { entityType: 'LEAD', entityId: followUp.leadId, actionUrl: `/follow-ups` }
        );
      });
      summary.followUpsDue += 1;
    }
  }

  // 6. Milestones overdue.
  const lateMilestones = await prisma.milestone.findMany({
    where: {
      status: { in: ['PENDING', 'IN_PROGRESS'] },
      dueDate: { lt: today },
    },
  });
  for (const milestone of lateMilestones) {
    // MongoDB documents may omit optional fields, so check the flag in JS rather than filtering `: null`.
    if (milestone.overdueNotifiedAt) continue;
    const plan = await prisma.billingPlan.findUnique({ where: { id: milestone.planId } });
    if (!plan || plan.status !== 'ACTIVE') continue;
    await prisma.$transaction(async (tx) => {
      await tx.milestone.update({ where: { id: milestone.id }, data: { overdueNotifiedAt: now } });
      await addNotification(
        tx,
        plan.ownerId,
        'MILESTONE_OVERDUE',
        'Milestone Overdue',
        `Milestone "${milestone.title}" for "${plan.name}" was due on ${milestone.dueDate.toISOString().slice(0, 10)}.`,
        plan.leadId || undefined,
        { entityType: 'MILESTONE', entityId: milestone.id, actionUrl: `/billing/plans/${plan.id}` }
      );
    });
    summary.milestonesOverdue += 1;
  }

  return summary;
}

async function invoiceStakeholderIds(
  db: Prisma.TransactionClient | typeof prisma,
  invoice: { planId?: string | null; createdById: string }
): Promise<string[]> {
  const ids = new Set<string>([invoice.createdById]);
  if (invoice.planId) {
    const plan = await db.billingPlan.findUnique({ where: { id: invoice.planId } });
    if (plan) {
      ids.add(plan.ownerId);
      ids.add(plan.createdById);
    }
  }
  return Array.from(ids);
}
