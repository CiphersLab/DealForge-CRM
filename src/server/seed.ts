import bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import { prisma } from '../lib/prisma';
import {
  INITIAL_ACTIVITIES,
  INITIAL_AI_SETTINGS,
  INITIAL_AUDIT_LOGS,
  INITIAL_BRANDS,
  INITIAL_CLIENTS,
  INITIAL_CONVERSATIONS,
  INITIAL_COUNTRIES,
  INITIAL_DEVELOPERS,
  INITIAL_FOLLOW_UPS,
  INITIAL_LEAD_SOURCES,
  INITIAL_LEAD_STATUSES,
  INITIAL_LEADS,
  INITIAL_MEETINGS,
  INITIAL_MESSAGES,
  INITIAL_NOTIFICATIONS,
  INITIAL_PACKAGES,
  INITIAL_PROPOSALS,
  INITIAL_SERVICES,
  INITIAL_USERS,
} from '../data/seed-data';
import type { Prisma } from '@prisma/client';

export const DEFAULT_SEED_PASSWORD = 'password123';

function parseDate(value: string | undefined | null): Date | undefined {
  if (!value) return undefined;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

/**
 * Wipes every collection and restores the original DealForge CRM demo data set.
 * Also used by the admin-only "Reset Demo Database" endpoint.
 */
export async function seedDatabase(): Promise<{ users: number; leads: number; proposals: number }> {
  const now = new Date();
  const passwordHash = await bcrypt.hash(DEFAULT_SEED_PASSWORD, 10);

  // Delete sequentially, children before parents, so Prisma's emulated
  // relation checks on MongoDB stay satisfied at every step.
  await prisma.emailLog.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.invoice.deleteMany();
  await prisma.milestone.deleteMany();
  await prisma.billingPlan.deleteMany();
  await prisma.invoiceSettings.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.proposal.deleteMany();
  await prisma.meeting.deleteMany();
  await prisma.followUp.deleteMany();
  await prisma.message.deleteMany();
  await prisma.conversation.deleteMany();
  await prisma.leadActivity.deleteMany();
  await prisma.leadAssignment.deleteMany();
  await prisma.lead.deleteMany();
  await prisma.client.deleteMany();
  await prisma.package.deleteMany();
  await prisma.proposalTemplate.deleteMany();
  await prisma.serviceType.deleteMany();
  await prisma.channelSource.deleteMany();
  await prisma.brand.deleteMany();
  await prisma.developer.deleteMany();
  await prisma.leadStatus.deleteMany();
  await prisma.country.deleteMany();
  await prisma.aiSettings.deleteMany();
  await prisma.counter.deleteMany();
  await prisma.user.deleteMany();

  // Users
  await prisma.user.createMany({
    data: INITIAL_USERS.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email.toLowerCase(),
      passwordHash,
      phone: u.phone,
      role: u.role,
      status: u.status,
      timezone: u.timezone,
      avatar: u.avatar,
      targetMonthlyRevenue: u.targetMonthlyRevenue,
      createdAt: parseDate(u.createdAt) ?? now,
      updatedAt: parseDate(u.createdAt) ?? now,
    })),
  });

  await prisma.country.createMany({
    data: INITIAL_COUNTRIES.map((c) => ({ ...c })),
  });
  await prisma.serviceType.createMany({ data: INITIAL_SERVICES.map((s) => ({ ...s })) });
  await prisma.brand.createMany({
    data: INITIAL_BRANDS.map((b) => ({
      ...b,
      createdAt: parseDate(b.createdAt) ?? now,
      updatedAt: parseDate(b.updatedAt) ?? now,
    })),
  });
  await prisma.developer.createMany({
    data: INITIAL_DEVELOPERS.map((d) => ({
      ...d,
      createdAt: parseDate(d.createdAt) ?? now,
      updatedAt: parseDate(d.updatedAt) ?? now,
    })),
  });
  await prisma.channelSource.createMany({
    data: INITIAL_LEAD_SOURCES.map((s) => ({
      ...s,
      createdAt: parseDate(s.createdAt) ?? now,
      updatedAt: parseDate(s.updatedAt) ?? now,
    })),
  });
  await prisma.leadStatus.createMany({ data: INITIAL_LEAD_STATUSES.map((s) => ({ ...s })) });
  await prisma.package.createMany({ data: INITIAL_PACKAGES.map((p) => ({ ...p })) });

  const brandForClient = Object.fromEntries(
    INITIAL_CLIENTS.map((c, i) => [c.id, INITIAL_BRANDS[i % INITIAL_BRANDS.length].id])
  );
  const developerForClient = Object.fromEntries(
    INITIAL_CLIENTS.map((c, i) => [c.id, INITIAL_DEVELOPERS[i % INITIAL_DEVELOPERS.length].id])
  );
  const sourceForClient = Object.fromEntries(
    INITIAL_CLIENTS.map((c) => {
      const lead = INITIAL_LEADS.find((l) => l.clientId === c.id);
      return [c.id, lead?.sourceId || 'src-direct'];
    })
  );

  await prisma.client.createMany({
    data: INITIAL_CLIENTS.map((c) => ({
      ...c,
      brandId: brandForClient[c.id],
      developerId: developerForClient[c.id],
      sourceId: sourceForClient[c.id],
      createdAt: parseDate(c.createdAt) ?? now,
      updatedAt: parseDate(c.updatedAt) ?? now,
    })),
  });

  await prisma.lead.createMany({
    data: INITIAL_LEADS.map((l) => ({
      ...l,
      brandId: brandForClient[l.clientId],
      archived: Boolean(l.archived),
      leadHitAt: parseDate(l.leadHitAt) ?? now,
      createdAt: parseDate(l.createdAt) ?? now,
      updatedAt: parseDate(l.updatedAt) ?? now,
    })),
  });

  await prisma.conversation.createMany({
    data: INITIAL_CONVERSATIONS.map((c) => ({
      ...c,
      startedAt: parseDate(c.startedAt) ?? now,
      endedAt: parseDate(c.endedAt),
    })),
  });

  await prisma.message.createMany({
    data: INITIAL_MESSAGES.map((m) => ({
      ...m,
      messageAt: parseDate(m.messageAt) ?? now,
      attachments: m.attachments?.map((a) => ({ ...a })) ?? [],
    })),
  });

  await prisma.followUp.createMany({
    data: INITIAL_FOLLOW_UPS.map((f) => ({
      ...f,
      scheduledAt: parseDate(f.scheduledAt) ?? now,
      completedAt: parseDate(f.completedAt),
      reminderAt: parseDate(f.reminderAt),
      createdAt: parseDate(f.createdAt) ?? now,
    })),
  });

  await prisma.meeting.createMany({
    data: INITIAL_MEETINGS.map((m) => ({
      ...m,
      meetingDate: parseDate(m.meetingDate) ?? now,
      createdAt: parseDate(m.createdAt) ?? now,
      requirements: m.requirements ?? [],
      servicesRequested: m.servicesRequested ?? [],
      concerns: m.concerns ?? [],
      objections: m.objections ?? [],
      decisions: m.decisions ?? [],
      actionItems: m.actionItems ?? [],
      nextSteps: m.nextSteps ?? [],
    })),
  });

  await prisma.proposal.createMany({
    data: INITIAL_PROPOSALS.map((p) => ({
      ...p,
      brandId: brandForClient[p.clientId],
      validUntil: parseDate(p.validUntil) ?? now,
      createdAt: parseDate(p.createdAt) ?? now,
      updatedAt: parseDate(p.updatedAt) ?? now,
    })),
  });

  await prisma.leadActivity.createMany({
    data: INITIAL_ACTIVITIES.map((a) => ({
      ...a,
      createdAt: parseDate(a.createdAt) ?? now,
    })),
  });

  await prisma.notification.createMany({
    data: INITIAL_NOTIFICATIONS.map((n) => ({
      ...n,
      createdAt: parseDate(n.createdAt) ?? now,
    })),
  });

  await prisma.auditLog.createMany({
    data: INITIAL_AUDIT_LOGS.map((a) => ({
      ...a,
      timestamp: parseDate(a.timestamp) ?? now,
    })),
  });

  const { hasApiKey: _hasApiKey, ...aiDefaults } = INITIAL_AI_SETTINGS;
  void _hasApiKey;
  await prisma.aiSettings.create({
    data: { id: 'default', ...aiDefaults },
  });

  await prisma.invoiceSettings.create({ data: { id: 'default' } });

  // ---- Sample billing plans, milestones, invoices and payments ----
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const year = now.getUTCFullYear();
  const firstOfMonth = new Date(Date.UTC(year, now.getUTCMonth(), 1));
  const firstOfNextMonth = new Date(Date.UTC(year, now.getUTCMonth() + 1, 1));
  const prevMonthStart = new Date(Date.UTC(year, now.getUTCMonth() - 1, 1));
  const addDays = (d: Date, days: number) => new Date(d.getTime() + days * 86400000);
  const fmtPeriod = (start: Date, endExclusive: Date) => {
    const f = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
    return `${f(start)} – ${f(addDays(endExclusive, -1))}`;
  };
  const token = () => randomBytes(24).toString('hex');
  const retainerName = 'ABC Ltd — monthly retainer';
  const retainerStart = firstOfMonth;
  const thisPeriod = fmtPeriod(firstOfMonth, firstOfNextMonth);
  const prevPeriod = fmtPeriod(prevMonthStart, firstOfMonth);

  await prisma.billingPlan.create({
    data: {
      id: 'plan-retainer-1024',
      name: retainerName,
      type: 'RECURRING',
      status: 'ACTIVE',
      clientId: 'client-1',
      brandId: 'brand-dealforge',
      leadId: 'lead-1024',
      currency: 'USD',
      totalValue: 4500,
      interval: 'MONTHLY',
      startDate: retainerStart,
      autoRenew: true,
      billingDay: 1,
      gracePeriodDays: 3,
      nextInvoiceAt: firstOfNextMonth,
      reminderDaysBefore: [7, 3, 1],
      notes: 'Monthly support and enhancement retainer.',
      ownerId: 'user-finance',
      createdById: 'user-finance',
      createdAt: prevMonthStart,
      updatedAt: today,
    },
  });

  await prisma.invoice.create({
    data: {
      id: 'inv-seed-1',
      invoiceNumber: `DF-${year}-0001`,
      clientId: 'client-1',
      brandId: 'brand-dealforge',
      leadId: 'lead-1024',
      planId: 'plan-retainer-1024',
      title: `${retainerName} — ${thisPeriod}`,
      description: 'Recurring billing cycle',
      items: [{ description: `${retainerName} (${thisPeriod})`, quantity: 1, unitPrice: 4500, amount: 4500 }],
      subtotal: 4500,
      discount: 0,
      tax: 0,
      taxRate: 0,
      total: 4500,
      amountPaid: 0,
      currency: 'USD',
      status: 'SENT',
      issueDate: firstOfMonth,
      dueDate: addDays(today, 5),
      sentAt: firstOfMonth,
      publicToken: token(),
      periodStart: firstOfMonth,
      periodEnd: addDays(firstOfNextMonth, -1),
      cycle: 2,
      terms: 'Payment due within 15 days of invoice date.',
      createdById: 'user-finance',
      createdAt: firstOfMonth,
      updatedAt: today,
    },
  });

  await prisma.invoice.create({
    data: {
      id: 'inv-seed-2',
      invoiceNumber: `DF-${year}-0002`,
      clientId: 'client-1',
      brandId: 'brand-dealforge',
      leadId: 'lead-1024',
      planId: 'plan-retainer-1024',
      title: `${retainerName} — ${prevPeriod}`,
      description: 'Recurring billing cycle',
      items: [{ description: `${retainerName} (${prevPeriod})`, quantity: 1, unitPrice: 4500, amount: 4500 }],
      subtotal: 4500,
      discount: 0,
      tax: 0,
      taxRate: 0,
      total: 4500,
      amountPaid: 4500,
      currency: 'USD',
      status: 'PAID',
      issueDate: prevMonthStart,
      dueDate: addDays(prevMonthStart, 15),
      sentAt: prevMonthStart,
      paidAt: addDays(prevMonthStart, 10),
      publicToken: token(),
      periodStart: prevMonthStart,
      periodEnd: addDays(firstOfMonth, -1),
      cycle: 1,
      terms: 'Payment due within 15 days of invoice date.',
      createdById: 'user-finance',
      createdAt: prevMonthStart,
      updatedAt: today,
    },
  });

  await prisma.payment.create({
    data: {
      id: 'pay-seed-1',
      invoiceId: 'inv-seed-2',
      clientId: 'client-1',
      amount: 4500,
      currency: 'USD',
      paidAt: addDays(prevMonthStart, 10),
      method: 'BANK_TRANSFER',
      reference: 'SEED-TXN-1001',
      notes: 'Seed sample payment.',
      recordedById: 'user-finance',
      createdAt: addDays(prevMonthStart, 10),
    },
  });

  const milestoneName = 'Enterprise Portal — milestone plan';
  await prisma.billingPlan.create({
    data: {
      id: 'plan-milestone-1026',
      name: milestoneName,
      type: 'MILESTONE',
      status: 'ACTIVE',
      clientId: 'client-3',
      brandId: brandForClient['client-3'],
      leadId: 'lead-1026',
      currency: 'USD',
      totalValue: 14000,
      interval: 'ONE_TIME',
      startDate: addDays(today, -30),
      autoRenew: false,
      gracePeriodDays: 3,
      reminderDaysBefore: [7, 3, 1],
      notes: 'Milestone-based enterprise portal engagement.',
      ownerId: 'user-finance',
      createdById: 'user-admin',
      createdAt: addDays(today, -30),
      updatedAt: today,
    },
  });

  await prisma.milestone.createMany({
    data: [
      {
        id: 'ms-seed-1',
        planId: 'plan-milestone-1026',
        title: 'Discovery & UX Blueprint',
        description: 'Requirements workshops, architecture and wireframes.',
        amount: 3500,
        percentage: 25,
        dueDate: addDays(today, -20),
        order: 1,
        status: 'APPROVED',
        completedAt: addDays(today, -19),
        approvedAt: addDays(today, -18),
        createdAt: addDays(today, -30),
        updatedAt: today,
      },
      {
        id: 'ms-seed-2',
        planId: 'plan-milestone-1026',
        title: 'Core Platform Development',
        description: 'Portal build, integrations and billing modules.',
        amount: 7000,
        percentage: 50,
        dueDate: addDays(today, 15),
        order: 2,
        status: 'IN_PROGRESS',
        createdAt: addDays(today, -30),
        updatedAt: today,
      },
      {
        id: 'ms-seed-3',
        planId: 'plan-milestone-1026',
        title: 'Launch & Handover',
        description: 'QA, deployment, training and handover.',
        amount: 3500,
        percentage: 25,
        dueDate: addDays(today, 45),
        order: 3,
        status: 'PENDING',
        createdAt: addDays(today, -30),
        updatedAt: today,
      },
    ],
  });

  await prisma.invoice.create({
    data: {
      id: 'inv-seed-3',
      invoiceNumber: `NCL-${year}-0001`,
      clientId: 'client-3',
      brandId: brandForClient['client-3'],
      leadId: 'lead-1026',
      planId: 'plan-milestone-1026',
      milestoneId: 'ms-seed-1',
      title: `${milestoneName} — Discovery & UX Blueprint`,
      description: 'Requirements workshops, architecture and wireframes.',
      items: [{ description: 'Discovery & UX Blueprint', quantity: 1, unitPrice: 3500, amount: 3500 }],
      subtotal: 3500,
      discount: 0,
      tax: 0,
      taxRate: 0,
      total: 3500,
      amountPaid: 0,
      currency: 'USD',
      status: 'OVERDUE',
      issueDate: addDays(today, -18),
      dueDate: addDays(today, -3),
      sentAt: addDays(today, -18),
      publicToken: token(),
      terms: 'Payment due within 15 days of invoice date.',
      notes: 'Milestone 1 invoice (sample overdue invoice).',
      createdById: 'user-finance',
      createdAt: addDays(today, -18),
      updatedAt: today,
    },
  });

  // Continue numbering after the highest seeded values.
  const leadSeq = INITIAL_LEADS.reduce((max, lead) => {
    const num = Number(lead.leadNumber.replace(/^LEAD-/, ''));
    return Number.isFinite(num) ? Math.max(max, num - 1000) : max;
  }, 0);
  const proposalSeq = INITIAL_PROPOSALS.reduce((max, proposal) => {
    const num = Number(proposal.proposalNumber.split('-').pop());
    return Number.isFinite(num) ? Math.max(max, num - 100) : max;
  }, 0);

  await prisma.counter.createMany({
    data: [
      { id: 'lead', seq: leadSeq },
      { id: 'proposal', seq: proposalSeq },
      { id: 'invoice:brand-dealforge', seq: 2 },
      { id: 'invoice:brand-cloud', seq: 1 },
      { id: 'invoice:brand-studio', seq: 0 },
    ] as Prisma.CounterCreateManyInput[],
  });

  return { users: INITIAL_USERS.length, leads: INITIAL_LEADS.length, proposals: INITIAL_PROPOSALS.length };
}
