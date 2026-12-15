import type {
  ActivityType,
  AuditEntityType,
  NotificationType,
  Prisma,
} from '@prisma/client';
import { newId } from '@/lib/ids';

export interface Actor {
  id: string;
  name: string;
}

export async function nextSequence(tx: Prisma.TransactionClient, key: string): Promise<number> {
  const counter = await tx.counter.upsert({
    where: { id: key },
    create: { id: key, seq: 1 },
    update: { seq: { increment: 1 } },
  });
  return counter.seq;
}

export async function recordAudit(
  tx: Prisma.TransactionClient,
  actor: Actor,
  action: string,
  entityType: AuditEntityType,
  entityId: string,
  oldValue?: string | null,
  newValue?: string | null
): Promise<void> {
  await tx.auditLog.create({
    data: {
      id: newId('audit'),
      userId: actor.id,
      userName: actor.name,
      action,
      entityType,
      entityId,
      oldValue: oldValue || undefined,
      newValue: newValue || undefined,
    },
  });
}

export async function addActivity(
  tx: Prisma.TransactionClient,
  leadId: string,
  userId: string,
  activityType: ActivityType,
  description: string,
  oldValue?: string | null,
  newValue?: string | null
): Promise<void> {
  await tx.leadActivity.create({
    data: {
      id: newId('act'),
      leadId,
      userId,
      activityType,
      description,
      oldValue: oldValue || undefined,
      newValue: newValue || undefined,
    },
  });
}

export interface NotificationLink {
  entityType?: string;
  entityId?: string;
  actionUrl?: string;
}

export async function addNotification(
  tx: Prisma.TransactionClient,
  userId: string,
  type: NotificationType,
  title: string,
  message: string,
  relatedLeadId?: string | null,
  link?: NotificationLink
): Promise<void> {
  await tx.notification.create({
    data: {
      id: newId('notif'),
      userId,
      type,
      title,
      message,
      relatedLeadId: relatedLeadId || undefined,
      entityType: link?.entityType,
      entityId: link?.entityId,
      actionUrl: link?.actionUrl,
      status: 'UNREAD',
    },
  });
}

/** Current date/time helpers used across billing sweeps and reminders. */
export function startOfUtcDay(date: Date = new Date()): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export function addUtcDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

export function addMonthsUtc(date: Date, months: number): Date {
  const next = new Date(date);
  const day = next.getUTCDate();
  next.setUTCDate(1);
  next.setUTCMonth(next.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
  next.setUTCDate(Math.min(day, lastDay));
  return next;
}

export function diffUtcDays(a: Date, b: Date): number {
  return Math.round((startOfUtcDay(a).getTime() - startOfUtcDay(b).getTime()) / 86400000);
}
