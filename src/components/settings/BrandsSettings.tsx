'use client';

import React, { useState } from 'react';
import { useCRM } from '../../context/CRMContext';
import { Brand } from '../../types/crm';
import { Modal } from '../common/Modal';
import { Plus, Edit2, Trash2, Building2, Star } from 'lucide-react';

const COLOR_OPTIONS = [
  'bg-indigo-600',
  'bg-sky-600',
  'bg-emerald-600',
  'bg-fuchsia-600',
  'bg-rose-600',
  'bg-amber-600',
  'bg-teal-600',
  'bg-purple-600',
  'bg-slate-700',
];

export const BrandsSettings: React.FC = () => {
  const {
    brands,
    leads,
    clients,
    proposals,
    billingPlans,
    invoices,
    channelSources,
    saveBrand,
    deleteBrand,
  } = useCRM();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Brand | null>(null);
  const [busy, setBusy] = useState(false);

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [color, setColor] = useState('bg-indigo-600');
  const [logoUrl, setLogoUrl] = useState('');
  const [order, setOrder] = useState('1');
  const [active, setActive] = useState(true);
  const [isDefault, setIsDefault] = useState(false);
  const [companyName, setCompanyName] = useState('');
  const [companyAddress, setCompanyAddress] = useState('');
  const [companyEmail, setCompanyEmail] = useState('');
  const [companyPhone, setCompanyPhone] = useState('');
  const [taxId, setTaxId] = useState('');
  const [bankDetails, setBankDetails] = useState('');
  const [invoicePrefix, setInvoicePrefix] = useState('');
  const [footerNote, setFooterNote] = useState('');
  const [currency, setCurrency] = useState('USD');

  const sorted = [...brands].sort((a, b) => a.order - b.order);

  const usageOf = (id: string) =>
    leads.filter((l) => l.brandId === id).length +
    clients.filter((c) => c.brandId === id).length +
    proposals.filter((p) => p.brandId === id).length +
    billingPlans.filter((p) => p.brandId === id).length +
    invoices.filter((i) => i.brandId === id).length +
    channelSources.filter((c) => c.brandId === id).length;

  const openAdd = () => {
    setEditing(null);
    setName('');
    setCode('');
    setColor('bg-indigo-600');
    setLogoUrl('');
    setOrder(String(sorted.length + 1));
    setActive(true);
    setIsDefault(false);
    setCompanyName('');
    setCompanyAddress('');
    setCompanyEmail('');
    setCompanyPhone('');
    setTaxId('');
    setBankDetails('');
    setInvoicePrefix('');
    setFooterNote('');
    setCurrency('USD');
    setModalOpen(true);
  };

  const openEdit = (b: Brand) => {
    setEditing(b);
    setName(b.name);
    setCode(b.code);
    setColor(b.color || 'bg-indigo-600');
    setLogoUrl(b.logoUrl || '');
    setOrder(String(b.order ?? 1));
    setActive(b.active);
    setIsDefault(b.isDefault);
    setCompanyName(b.companyName || '');
    setCompanyAddress(b.companyAddress || '');
    setCompanyEmail(b.companyEmail || '');
    setCompanyPhone(b.companyPhone || '');
    setTaxId(b.taxId || '');
    setBankDetails(b.bankDetails || '');
    setInvoicePrefix(b.invoicePrefix || '');
    setFooterNote(b.footerNote || '');
    setCurrency(b.currency || 'USD');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    await saveBrand({
      ...(editing ? { id: editing.id } : {}),
      name: name.trim(),
      code: code.trim() || undefined,
      color,
      logoUrl: logoUrl.trim() || undefined,
      order: Number(order) || 1,
      active: editing?.isDefault ? true : active,
      isDefault: editing?.isDefault ? true : isDefault,
      companyName,
      companyAddress,
      companyEmail,
      companyPhone,
      taxId,
      bankDetails,
      invoicePrefix: invoicePrefix.trim() || undefined,
      footerNote,
      currency: currency.trim().toUpperCase() || '',
    } as Partial<Brand>);
    setBusy(false);
    setModalOpen(false);
  };

  const handleDelete = async (b: Brand) => {
    const others = sorted.filter((x) => x.id !== b.id);
    const replacement = others.find((x) => x.active) || others[0] || null;
    const used = usageOf(b.id);
    const message = replacement
      ? `Delete brand "${b.name}"? ${used} record(s) using it will be moved to "${replacement.name}"${b.isDefault ? `, which will become the new default brand` : ''}. This cannot be undone.`
      : `Delete brand "${b.name}"? It is the only brand; ${used} record(s) will be unassigned from any brand. You can add a new brand later.`;
    if (!window.confirm(message)) return;
    setBusy(true);
    await deleteBrand(b.id);
    setBusy(false);
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black text-slate-900 tracking-tight">Brands / Businesses</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Multiple business entities used as an attribute, filter and report dimension. Each brand can carry its own invoice identity and numbering prefix.
          </p>
        </div>
        <button
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs cursor-pointer self-start"
        >
          <Plus className="w-3.5 h-3.5" /> Add Brand
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {sorted.map((b) => {
          const used = usageOf(b.id);
          return (
            <div key={b.id} className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`w-10 h-10 rounded-xl ${b.color || 'bg-indigo-600'} text-white flex items-center justify-center shrink-0`}>
                    <Building2 className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-slate-900 truncate">{b.name}</h3>
                      {b.isDefault && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 inline-flex items-center gap-1">
                          <Star className="w-2.5 h-2.5" /> Default
                        </span>
                      )}
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${b.active ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-500 border-slate-200'}`}>
                        {b.active ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                      {b.code} · prefix {b.invoicePrefix} · order {b.order}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button onClick={() => openEdit(b)} className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer" title="Edit">
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(b)}
                    disabled={busy}
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                    title="Delete brand (records move to the next/default brand, or are unassigned if it is the last brand)"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 pt-2 border-t border-slate-100">
                <div><span className="text-slate-400">Invoice name:</span> <span className="font-semibold text-slate-800">{b.companyName || b.name}</span></div>
                <div><span className="text-slate-400">Email:</span> {b.companyEmail || '—'}</div>
                <div><span className="text-slate-400">Tax ID:</span> {b.taxId || '—'}</div>
                <div><span className="text-slate-400">Used by:</span> {used} record(s)</div>
              </div>
            </div>
          );
        })}
        {sorted.length === 0 && (
          <div className="md:col-span-2 p-10 text-center text-sm text-slate-400 bg-white rounded-2xl border border-dashed border-slate-300">
            No brands yet. Add your first business brand.
          </div>
        )}
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Brand: ${editing.name}` : 'Add Brand'}
        subtitle="Business identity, invoice details and numbering prefix"
        maxWidth="3xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Brand Name *</label>
              <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Acme Studios" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Code (optional)</label>
              <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Auto from name" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 uppercase" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Color</label>
              <select value={color} onChange={(e) => setColor(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 bg-white">
                {COLOR_OPTIONS.map((c) => (
                  <option key={c} value={c}>{c.replace('bg-', '').replace('-600', '').replace('-700', '')}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Invoice Prefix</label>
              <input value={invoicePrefix} onChange={(e) => setInvoicePrefix(e.target.value.toUpperCase())} placeholder="e.g. ACME" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 font-mono" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Default Currency (optional)</label>
              <input value={currency} onChange={(e) => setCurrency(e.target.value.toUpperCase())} maxLength={3} placeholder="USD" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Order</label>
              <input type="number" min="1" value={order} onChange={(e) => setOrder(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Legal / Invoice Company Name</label>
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
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Company Address</label>
            <textarea rows={2} value={companyAddress} onChange={(e) => setCompanyAddress(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Bank / Payment Instructions</label>
              <textarea rows={4} value={bankDetails} onChange={(e) => setBankDetails(e.target.value)} placeholder="Leaves global invoice settings value if blank when printing" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 font-mono" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Logo URL (optional)</label>
              <input value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} placeholder="https://…" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 mb-3" />
              <label className="block font-semibold text-slate-700 mb-1">Footer Note</label>
              <input value={footerNote} onChange={(e) => setFooterNote(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
            </div>
          </div>
          <div className="flex flex-wrap gap-4 p-3 rounded-xl bg-slate-50 border border-slate-200">
            <label className={`flex items-center gap-2 ${editing?.isDefault ? 'text-slate-400' : 'text-slate-700 cursor-pointer'}`}>
              <input type="checkbox" checked={editing?.isDefault ? true : isDefault} disabled={Boolean(editing?.isDefault)} onChange={(e) => setIsDefault(e.target.checked)} className="rounded border-slate-300" />
              <span>Default brand for new leads/invoices</span>
            </label>
            {editing && (
              <label className={`flex items-center gap-2 ${editing.isDefault ? 'text-slate-400' : 'text-slate-700 cursor-pointer'}`}>
                <input type="checkbox" checked={editing.isDefault ? true : active} disabled={editing.isDefault} onChange={(e) => setActive(e.target.checked)} className="rounded border-slate-300" />
                <span>Active</span>
              </label>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer">Cancel</button>
            <button type="submit" disabled={busy} className="px-5 py-2 rounded-xl font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 cursor-pointer">
              {busy ? 'Saving…' : editing ? 'Save Brand' : 'Add Brand'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
