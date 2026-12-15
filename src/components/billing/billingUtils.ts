import type { BillingInterval, Invoice, InvoiceStatus } from '@/types/crm';

export function formatMoney(amount: number, currency = 'USD'): string {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount || 0);
  } catch {
    return `${currency} ${(amount || 0).toLocaleString()}`;
  }
}

export function formatDate(value: string | Date | undefined | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatDateInput(value: string | Date | undefined | null): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export function todayInput(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysInput(days: number): string {
  return new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
}

export function invoiceBalance(invoice: Pick<Invoice, 'total' | 'amountPaid'>): number {
  return Math.max(0, Math.round(((invoice.total || 0) - (invoice.amountPaid || 0)) * 100) / 100);
}

export function isInvoiceOverdue(invoice: Pick<Invoice, 'status' | 'dueDate' | 'total' | 'amountPaid'>): boolean {
  if (invoice.status === 'OVERDUE') return true;
  if (!['SENT', 'PARTIALLY_PAID'].includes(invoice.status)) return false;
  if (invoiceBalance(invoice) <= 0.005) return false;
  const today = new Date();
  const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  return new Date(invoice.dueDate) < start;
}

export const INVOICE_STATUS_STYLES: Record<InvoiceStatus, string> = {
  DRAFT: 'bg-slate-100 text-slate-700 border-slate-200',
  SCHEDULED: 'bg-sky-50 text-sky-700 border-sky-200',
  SENT: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  PARTIALLY_PAID: 'bg-amber-50 text-amber-700 border-amber-200',
  PAID: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  OVERDUE: 'bg-rose-50 text-rose-700 border-rose-200',
  VOID: 'bg-slate-100 text-slate-400 border-slate-200',
};

export const BILLING_STATUS_STYLES: Record<string, string> = {
  DRAFT: 'bg-slate-100 text-slate-700 border-slate-200',
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PAUSED: 'bg-amber-50 text-amber-700 border-amber-200',
  COMPLETED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  CANCELLED: 'bg-rose-50 text-rose-700 border-rose-200',
};

export const MILESTONE_STATUS_STYLES: Record<string, string> = {
  PENDING: 'bg-slate-100 text-slate-700 border-slate-200',
  IN_PROGRESS: 'bg-sky-50 text-sky-700 border-sky-200',
  COMPLETED: 'bg-amber-50 text-amber-700 border-amber-200',
  APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CANCELLED: 'bg-slate-100 text-slate-400 border-slate-200',
};

export function intervalLabel(interval: BillingInterval): string {
  switch (interval) {
    case 'MONTHLY':
      return 'month';
    case 'QUARTERLY':
      return 'quarter';
    case 'YEARLY':
      return 'year';
    default:
      return 'one-time';
  }
}

export function monthlyEquivalent(amount: number, interval: BillingInterval): number {
  if (interval === 'MONTHLY') return amount;
  if (interval === 'QUARTERLY') return amount / 3;
  if (interval === 'YEARLY') return amount / 12;
  return 0;
}
