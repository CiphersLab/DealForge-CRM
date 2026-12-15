'use client';

import React, { useState } from 'react';
import { useCRM } from '@/context/CRMContext';
import { CheckCircle2, Clock, Save, Building2, Landmark, BellRing } from 'lucide-react';

export const InvoiceSettingsPage: React.FC = () => {
  const { invoiceSettings, updateInvoiceSettings, can } = useCRM();
  const readOnly = !can('invoice-settings:manage');

  const [companyName, setCompanyName] = useState(invoiceSettings.companyName);
  const [companyAddress, setCompanyAddress] = useState(invoiceSettings.companyAddress);
  const [companyEmail, setCompanyEmail] = useState(invoiceSettings.companyEmail);
  const [companyPhone, setCompanyPhone] = useState(invoiceSettings.companyPhone);
  const [taxId, setTaxId] = useState(invoiceSettings.taxId);
  const [bankDetails, setBankDetails] = useState(invoiceSettings.bankDetails);
  const [defaultCurrency, setDefaultCurrency] = useState(invoiceSettings.defaultCurrency);
  const [defaultTaxRate, setDefaultTaxRate] = useState(String(invoiceSettings.defaultTaxRate));
  const [defaultDueDays, setDefaultDueDays] = useState(String(invoiceSettings.defaultDueDays));
  const [invoicePrefix, setInvoicePrefix] = useState(invoiceSettings.invoicePrefix);
  const [defaultTerms, setDefaultTerms] = useState(invoiceSettings.defaultTerms);
  const [footerNote, setFooterNote] = useState(invoiceSettings.footerNote);
  const [reminderBefore, setReminderBefore] = useState(invoiceSettings.reminderDaysBefore.join(', '));
  const [reminderAfter, setReminderAfter] = useState(invoiceSettings.reminderDaysAfter.join(', '));
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const parseDays = (value: string) =>
    value
      .split(',')
      .map((v) => Number(v.trim()))
      .filter((n) => Number.isFinite(n) && n >= 0 && n <= 120);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setSaved(false);
    await updateInvoiceSettings({
      companyName,
      companyAddress,
      companyEmail,
      companyPhone,
      taxId,
      bankDetails,
      defaultCurrency,
      defaultTaxRate: Number(defaultTaxRate) || 0,
      defaultDueDays: Number(defaultDueDays) || 15,
      invoicePrefix,
      defaultTerms,
      footerNote,
      reminderDaysBefore: parseDays(reminderBefore),
      reminderDaysAfter: parseDays(reminderAfter),
    });
    setBusy(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl font-black text-slate-900 tracking-tight">Invoice Settings</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Company details, bank instructions, numbering, defaults and automated reminder schedule
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-5">
        <fieldset disabled={readOnly} className="space-y-5">
          {/* Company */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-indigo-600" /> Company Details (shown on invoices)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Legal / Trading Name</label>
                <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tax / VAT / GST ID</label>
                <input value={taxId} onChange={(e) => setTaxId(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Billing Email</label>
                <input type="email" value={companyEmail} onChange={(e) => setCompanyEmail(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Billing Phone</label>
                <input value={companyPhone} onChange={(e) => setCompanyPhone(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Company Address</label>
                <textarea rows={2} value={companyAddress} onChange={(e) => setCompanyAddress(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
              </div>
            </div>
          </div>

          {/* Payment instructions */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Landmark className="w-4 h-4 text-indigo-600" /> Payment Instructions
            </h3>
            <div className="text-xs">
              <label className="block font-semibold text-slate-700 mb-1">Bank / Payment Details (shown on every invoice)</label>
              <textarea rows={4} value={bankDetails} onChange={(e) => setBankDetails(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 font-mono" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Default Currency</label>
                <input value={defaultCurrency} onChange={(e) => setDefaultCurrency(e.target.value.toUpperCase())} maxLength={3} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Default Tax Rate (%)</label>
                <input type="number" min="0" max="100" step="0.01" value={defaultTaxRate} onChange={(e) => setDefaultTaxRate(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Payment Terms (days)</label>
                <input type="number" min="0" max="365" value={defaultDueDays} onChange={(e) => setDefaultDueDays(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Invoice Prefix</label>
                <input value={invoicePrefix} onChange={(e) => setInvoicePrefix(e.target.value.toUpperCase())} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 font-mono" />
                <p className="text-[11px] text-slate-400 mt-1">Numbers look like {invoicePrefix || 'INV'}-{new Date().getFullYear()}-0004</p>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Default Terms</label>
                <input value={defaultTerms} onChange={(e) => setDefaultTerms(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Footer Note</label>
                <input value={footerNote} onChange={(e) => setFooterNote(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
              </div>
            </div>
          </div>

          {/* Reminders */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <BellRing className="w-4 h-4 text-indigo-600" /> Automated Invoice Reminders
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Days Before Due Date (comma separated)</label>
                <input value={reminderBefore} onChange={(e) => setReminderBefore(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 font-mono" placeholder="7, 3, 1" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Days After Due Date for Overdue Reminders</label>
                <input value={reminderAfter} onChange={(e) => setReminderAfter(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 font-mono" placeholder="1, 7, 14" />
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 leading-relaxed flex gap-2">
              <Clock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <div>
                <strong>node-cron schedule:</strong> the in-process scheduler runs <code className="font-mono">BILLING_CRON_SCHEDULE</code>{' '}
                (default <code className="font-mono">0 8 * * *</code>, timezone <code className="font-mono">UTC</code>) when the Next.js
                server starts. It generates recurring invoices, issues scheduled invoices, marks overdue items, sends Resend emails and
                creates follow-up/milestone alerts. Admins/Finance can also run it from <strong>Billing Overview → Run Billing Sweep</strong>{' '}
                or via <code className="font-mono">POST /api/cron/billing</code>.
              </div>
            </div>
            <div className="p-3 rounded-xl bg-indigo-50/60 border border-indigo-100 text-[11px] text-indigo-900 leading-relaxed">
              Email delivery uses Resend. Set <code className="font-mono">RESEND_API_KEY</code>, <code className="font-mono">EMAIL_FROM</code>{' '}
              (a verified sender/domain) and <code className="font-mono">APP_URL</code> in your environment. Without a key, emails are logged
              as SKIPPED in the invoice delivery panel and the in-app notifications still work.
            </div>
          </div>
        </fieldset>

        <div className="flex items-center justify-between gap-3">
          <div>
            {saved && (
              <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4" /> Invoice settings saved
              </span>
            )}
          </div>
          {!readOnly && (
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-xl shadow-xs cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> {busy ? 'Saving…' : 'Save Invoice Settings'}
            </button>
          )}
        </div>
      </form>
    </div>
  );
};
