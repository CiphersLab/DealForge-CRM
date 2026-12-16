import { Resend } from 'resend';
import { prisma } from '@/lib/prisma';
import { newId } from '@/lib/ids';
import type { Client, EmailStatus, Invoice, InvoiceSettings, Payment } from '@/types/crm';

export interface SendEmailInput {
  to: string | string[];
  cc?: string | string[];
  subject: string;
  html: string;
  template: string;
  relatedEntityType?: string;
  relatedEntityId?: string;
  idempotencyKey?: string;
}

export interface SendEmailResult {
  status: EmailStatus;
  logId?: string;
  id?: string;
  error?: string;
  skipped?: boolean;
}

function normalizeList(value: string | string[] | undefined): string[] {
  if (!value) return [];
  const list = Array.isArray(value) ? value : value.split(',');
  return list.map((item) => item.trim()).filter(Boolean);
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatMoney(amount: number, currency = 'USD'): string {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(amount || 0);
  } catch {
    return `${currency} ${(amount || 0).toLocaleString()}`;
  }
}

export function formatDate(date: string | Date | undefined): string {
  if (!date) return '—';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export function appUrl(): string {
  return (process.env.APP_URL || process.env.NEXTAUTH_URL || 'http://localhost:3000').replace(/\/$/, '');
}

/**
 * Sends an email via Resend and records every attempt in EmailLog.
 * Never throws — billing transactions should not depend on email delivery.
 */
export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const to = normalizeList(input.to).join(', ');
  const cc = normalizeList(input.cc).join(', ');

  try {
    if (input.idempotencyKey) {
      const existing = await prisma.emailLog.findFirst({
        where: { idempotencyKey: input.idempotencyKey, status: { in: ['SENT', 'PENDING', 'SKIPPED'] } },
      });
      if (existing) {
        return { status: existing.status as EmailStatus, logId: existing.id, skipped: true };
      }
    }

    const log = await prisma.emailLog.create({
      data: {
        id: newId('email'),
        to,
        cc: cc || undefined,
        subject: input.subject,
        template: input.template,
        status: 'PENDING',
        provider: 'resend',
        relatedEntityType: input.relatedEntityType,
        relatedEntityId: input.relatedEntityId,
        idempotencyKey: input.idempotencyKey,
      },
    });

    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      const error = 'RESEND_API_KEY is not configured; email was not sent.';
      await prisma.emailLog.update({ where: { id: log.id }, data: { status: 'SKIPPED', error } });
      return { status: 'SKIPPED', logId: log.id, error };
    }

    const resend = new Resend(apiKey);
    const from = process.env.EMAIL_FROM || 'DealForge CRM <onboarding@resend.dev>';
    const result = await resend.emails.send({
      from,
      to: normalizeList(input.to),
      cc: cc ? normalizeList(cc) : undefined,
      subject: input.subject,
      html: input.html,
    });

    if (result.error) {
      const error = result.error.message || 'Resend rejected the email.';
      await prisma.emailLog.update({ where: { id: log.id }, data: { status: 'FAILED', error } });
      return { status: 'FAILED', logId: log.id, error };
    }

    const providerMessageId = result.data?.id;
    await prisma.emailLog.update({
      where: { id: log.id },
      data: { status: 'SENT', providerMessageId, sentAt: new Date() },
    });
    return { status: 'SENT', logId: log.id, id: providerMessageId };
  } catch (error) {
    console.error('[email] send failed:', error);
    return {
      status: 'FAILED',
      error: error instanceof Error ? error.message : 'Email send failed.',
    };
  }
}

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

function emailShell(opts: { companyName: string; heading: string; intro: string; body: string; footer?: string }) {
  return `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
    <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
      <div style="background:#0f172a;color:#ffffff;padding:22px 28px;">
        <div style="font-size:16px;font-weight:800;letter-spacing:0.3px;">${escapeHtml(opts.companyName)}</div>
        <div style="font-size:11px;color:#94a3b8;margin-top:3px;">Billing &amp; Accounts Receivable</div>
      </div>
      <div style="padding:28px;">
        <h1 style="margin:0 0 10px;font-size:20px;color:#0f172a;">${escapeHtml(opts.heading)}</h1>
        <p style="margin:0 0 18px;font-size:13px;line-height:1.6;color:#475569;">${opts.intro}</p>
        ${opts.body}
        <p style="margin:22px 0 0;font-size:11px;color:#94a3b8;line-height:1.5;">${escapeHtml(opts.footer || '')}</p>
      </div>
    </div>
  </body>
</html>`;
}

export type InvoiceEmailKind = 'invoice' | 'reminder' | 'overdue' | 'receipt';

export function buildInvoiceEmail(opts: {
  kind: InvoiceEmailKind;
  invoice: Invoice;
  client: Client;
  settings: InvoiceSettings;
  payment?: Payment;
  daysOffset?: number;
}): { subject: string; html: string } {
  const { kind, invoice, client, settings, payment } = opts;
  const money = (n: number) => formatMoney(n, invoice.currency);
  const balance = Math.max(0, invoice.total - invoice.amountPaid);
  const isReceipt = kind === 'receipt';
  const viewUrl = invoice.publicToken
    ? `${appUrl()}/invoice/${invoice.publicToken}`
    : `${appUrl()}/billing/invoices/${invoice.id}`;

  let subject: string;
  let heading: string;
  let intro: string;

  if (isReceipt) {
    subject = `Payment receipt — ${invoice.invoiceNumber}`;
    heading = invoice.amountPaid >= invoice.total ? 'Payment received — thank you' : 'Partial payment received';
    intro = `We have received your payment for invoice <strong>${escapeHtml(invoice.invoiceNumber)}</strong>. A summary is below.`;
  } else if (kind === 'reminder') {
    const days = opts.daysOffset ?? 0;
    subject =
      days > 0
        ? `Reminder: invoice ${invoice.invoiceNumber} is due in ${days} day${days === 1 ? '' : 's'}`
        : `Reminder: invoice ${invoice.invoiceNumber} is due today`;
    heading = days > 0 ? `Invoice due in ${days} day${days === 1 ? '' : 's'}` : 'Invoice due today';
    intro = `This is a friendly reminder that invoice <strong>${escapeHtml(invoice.invoiceNumber)}</strong> for ${escapeHtml(client.companyName)} has an outstanding balance of <strong>${money(balance)}</strong>, due on ${escapeHtml(formatDate(invoice.dueDate))}.`;
  } else if (kind === 'overdue') {
    subject = `Overdue invoice ${invoice.invoiceNumber} — ${money(balance)} outstanding`;
    heading = 'Invoice overdue';
    intro = `Invoice <strong>${escapeHtml(invoice.invoiceNumber)}</strong> for ${escapeHtml(client.companyName)} was due on ${escapeHtml(formatDate(invoice.dueDate))} and remains unpaid. The outstanding balance is <strong>${money(balance)}</strong>. Please arrange payment at your earliest convenience or contact us if you need assistance.`;
  } else {
    subject = `Invoice ${invoice.invoiceNumber} from ${settings.companyName}`;
    heading = `Invoice ${invoice.invoiceNumber}`;
    intro = `Please find your invoice from ${escapeHtml(settings.companyName)}. The invoice is due on ${escapeHtml(formatDate(invoice.dueDate))}.`;
  }

  const rows = invoice.items
    .map(
      (item) => `<tr>
        <td style="padding:6px 0;border-bottom:1px solid #e2e8f0;font-size:12px;color:#334155;">${escapeHtml(item.description)}</td>
        <td style="padding:6px 0;border-bottom:1px solid #e2e8f0;font-size:12px;color:#334155;text-align:center;">${item.quantity}</td>
        <td style="padding:6px 0;border-bottom:1px solid #e2e8f0;font-size:12px;color:#334155;text-align:right;">${money(item.amount)}</td>
      </tr>`
    )
    .join('');

  const paymentRow = payment
    ? `<tr><td colspan="2" style="padding:6px 0;font-size:12px;color:#047857;">Payment received (${escapeHtml(formatDate(payment.paidAt))} · ${escapeHtml(payment.method.replace(/_/g, ' '))}${payment.reference ? ` · ${escapeHtml(payment.reference)}` : ''})</td><td style="padding:6px 0;font-size:12px;color:#047857;text-align:right;">-${money(payment.amount)}</td></tr>`
    : '';

  const body = `
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:16px 18px;margin-bottom:16px;">
      <div style="font-size:13px;font-weight:700;color:#0f172a;margin-bottom:2px;">${escapeHtml(invoice.title || invoice.invoiceNumber)}</div>
      <div style="font-size:11px;color:#64748b;">Bill to: ${escapeHtml(client.companyName)} · ${escapeHtml(client.name)}</div>
    </div>
    <table style="width:100%;border-collapse:collapse;margin-bottom:12px;">
      <thead><tr>
        <th style="text-align:left;font-size:10px;text-transform:uppercase;color:#94a3b8;padding-bottom:4px;">Description</th>
        <th style="text-align:center;font-size:10px;text-transform:uppercase;color:#94a3b8;padding-bottom:4px;">Qty</th>
        <th style="text-align:right;font-size:10px;text-transform:uppercase;color:#94a3b8;padding-bottom:4px;">Amount</th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
      <tbody>
        <tr><td style="font-size:12px;color:#64748b;padding:2px 0;">Subtotal</td><td style="text-align:right;font-size:12px;color:#334155;">${money(invoice.subtotal)}</td></tr>
        ${invoice.discount > 0 ? `<tr><td style="font-size:12px;color:#64748b;padding:2px 0;">Discount</td><td style="text-align:right;font-size:12px;color:#047857;">-${money(invoice.discount)}</td></tr>` : ''}
        ${invoice.tax > 0 ? `<tr><td style="font-size:12px;color:#64748b;padding:2px 0;">Tax</td><td style="text-align:right;font-size:12px;color:#334155;">${money(invoice.tax)}</td></tr>` : ''}
        <tr><td style="font-size:13px;font-weight:700;color:#0f172a;padding:6px 0;border-top:1px solid #e2e8f0;">Total</td><td style="text-align:right;font-size:13px;font-weight:700;color:#0f172a;padding:6px 0;border-top:1px solid #e2e8f0;">${money(invoice.total)}</td></tr>
        ${paymentRow}
        ${invoice.amountPaid > 0 ? `<tr><td style="font-size:12px;color:#64748b;padding:2px 0;">Paid to date</td><td style="text-align:right;font-size:12px;color:#334155;">${money(invoice.amountPaid)}</td></tr>` : ''}
        <tr><td style="font-size:13px;font-weight:700;color:#4338ca;padding:4px 0;">Balance due</td><td style="text-align:right;font-size:13px;font-weight:700;color:#4338ca;padding:4px 0;">${money(balance)}</td></tr>
      </tbody>
    </table>
    <table style="width:100%;margin-bottom:18px;"><tr>
      <td style="text-align:center;">
        <a href="${escapeHtml(viewUrl)}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;font-size:13px;font-weight:700;padding:11px 22px;border-radius:10px;">View invoice &amp; download PDF</a>
      </td>
    </tr></table>
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:14px 16px;font-size:11px;color:#475569;line-height:1.6;">
      <strong style="color:#0f172a;">Payment instructions</strong><br/>
      ${escapeHtml(settings.bankDetails).replace(/\n/g, '<br/>')}
      ${invoice.terms ? `<br/><br/>${escapeHtml(invoice.terms)}` : ''}
    </div>`;

  const html = emailShell({
    companyName: settings.companyName,
    heading,
    intro,
    body,
    footer: `${settings.companyName} · ${settings.companyEmail}${settings.companyPhone ? ` · ${settings.companyPhone}` : ''}${settings.taxId ? ` · Tax ID: ${settings.taxId}` : ''}<br/>${settings.footerNote}`,
  });
  return { subject, html };
}

export async function sendInvoiceNotificationEmail(opts: {
  kind: InvoiceEmailKind;
  invoice: Invoice;
  client: Client;
  settings: InvoiceSettings;
  payment?: Payment;
  daysOffset?: number;
  idempotencyKey?: string;
}): Promise<SendEmailResult> {
  const { subject, html } = buildInvoiceEmail(opts);
  const to = opts.client.billingEmail || opts.client.email;
  if (!to) {
    return { status: 'SKIPPED', error: 'Client has no billing email.' };
  }
  return sendEmail({
    to,
    subject,
    html,
    template: `invoice_${opts.kind}`,
    relatedEntityType: 'INVOICE',
    relatedEntityId: opts.invoice.id,
    idempotencyKey: opts.idempotencyKey,
  });
}

export async function sendWelcomeEmail(opts: { to: string; name: string; password: string }): Promise<SendEmailResult> {
  const body = `
    <p style="margin:0 0 14px;font-size:13px;color:#334155;">Hi ${escapeHtml(opts.name)},</p>
    <p style="margin:0 0 14px;font-size:13px;line-height:1.6;color:#475569;">An account has been created for you on DealForge CRM. Sign in with the temporary credentials below and update your profile details after your first login.</p>
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:14px 16px;font-size:13px;color:#0f172a;line-height:1.7;">
      <div><strong>Email:</strong> ${escapeHtml(opts.to)}</div>
      <div><strong>Temporary password:</strong> ${escapeHtml(opts.password)}</div>
    </div>
    <table style="width:100%;margin-top:18px;"><tr><td style="text-align:center;">
      <a href="${escapeHtml(appUrl())}/login" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;font-size:13px;font-weight:700;padding:11px 22px;border-radius:10px;">Sign in to DealForge CRM</a>
    </td></tr></table>`;
  const html = emailShell({
    companyName: 'DealForge CRM',
    heading: 'Welcome to DealForge CRM',
    intro: 'Your workspace account is ready.',
    body,
    footer: 'If you were not expecting this invitation, please contact your administrator.',
  });
  return sendEmail({
    to: opts.to,
    subject: 'Welcome to DealForge CRM — your account is ready',
    html,
    template: 'user_welcome',
    relatedEntityType: 'USER',
    idempotencyKey: `welcome:${opts.to.toLowerCase()}:${Date.now()}`,
  });
}
