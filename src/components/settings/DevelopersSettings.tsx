'use client';

import React, { useState } from 'react';
import { useCRM } from '../../context/CRMContext';
import { Developer } from '../../types/crm';
import { Modal } from '../common/Modal';
import { Plus, Edit2, Trash2, Code2 } from 'lucide-react';

const COLOR_OPTIONS = [
  'bg-emerald-600',
  'bg-sky-600',
  'bg-indigo-600',
  'bg-amber-600',
  'bg-purple-600',
  'bg-rose-600',
  'bg-teal-600',
  'bg-slate-700',
];

export const DevelopersSettings: React.FC = () => {
  const { developers, clients, leads, saveDeveloper, deleteDeveloper } = useCRM();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Developer | null>(null);
  const [busy, setBusy] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [color, setColor] = useState('bg-emerald-600');
  const [skills, setSkills] = useState('');
  const [order, setOrder] = useState('1');
  const [active, setActive] = useState(true);

  const sorted = [...developers].sort((a, b) => a.order - b.order);
  const clientCount = (id: string) => clients.filter((c) => c.developerId === id).length;
  const leadCount = (id: string) => {
    const clientIds = new Set(clients.filter((c) => c.developerId === id).map((c) => c.id));
    return leads.filter((l) => clientIds.has(l.clientId)).length;
  };

  const openAdd = () => {
    setEditing(null);
    setName('');
    setEmail('');
    setPhone('');
    setAvatarUrl('');
    setColor('bg-emerald-600');
    setSkills('');
    setOrder(String(sorted.length + 1));
    setActive(true);
    setModalOpen(true);
  };

  const openEdit = (d: Developer) => {
    setEditing(d);
    setName(d.name);
    setEmail(d.email);
    setPhone(d.phone || '');
    setAvatarUrl(d.avatarUrl || '');
    setColor(d.color || 'bg-emerald-600');
    setSkills((d.skills || []).join(', '));
    setOrder(String(d.order ?? 1));
    setActive(d.active);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    setBusy(true);
    await saveDeveloper({
      ...(editing ? { id: editing.id } : {}),
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone,
      avatarUrl: avatarUrl.trim() || undefined,
      color,
      skills: skills.split(',').map((s) => s.trim()).filter(Boolean),
      order: Number(order) || 1,
      active,
    } as Partial<Developer>);
    setBusy(false);
    setModalOpen(false);
  };

  const handleDelete = async (d: Developer) => {
    if (!window.confirm(`Delete developer "${d.name}"? Only developers with no assigned clients can be deleted.`)) return;
    setBusy(true);
    await deleteDeveloper(d.id);
    setBusy(false);
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black text-slate-900 tracking-tight">Developers</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Directory of developers for client assignment, filtering and reporting. One developer can be assigned to multiple clients. Directory only — no login access.
          </p>
        </div>
        <button
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs cursor-pointer self-start"
        >
          <Plus className="w-3.5 h-3.5" /> Add Developer
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {sorted.map((d) => {
          const clientsCount = clientCount(d.id);
          return (
            <div key={d.id} className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`w-10 h-10 rounded-xl ${d.color || 'bg-emerald-600'} text-white flex items-center justify-center shrink-0 font-bold text-sm`}>
                    {d.name.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-slate-900 truncate">{d.name}</h3>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${d.active ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-500 border-slate-200'}`}>
                        {d.active ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500">{d.email}{d.phone ? ` · ${d.phone}` : ''}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button onClick={() => openEdit(d)} className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer" title="Edit">
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(d)}
                    disabled={busy || clientsCount > 0}
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                    title={clientsCount > 0 ? `Assigned to ${clientsCount} client(s) — reassign first` : 'Delete'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(d.skills || []).map((skill) => (
                  <span key={skill} className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                    {skill}
                  </span>
                ))}
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-100">
                <span className="inline-flex items-center gap-1"><Code2 className="w-3 h-3" /> {clientsCount} client(s) · {leadCount(d.id)} lead(s)</span>
                <span>Order {d.order}</span>
              </div>
            </div>
          );
        })}
        {sorted.length === 0 && (
          <div className="md:col-span-2 p-10 text-center text-sm text-slate-400 bg-white rounded-2xl border border-dashed border-slate-300">
            No developers yet. Add your first developer to start assigning clients.
          </div>
        )}
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Developer: ${editing.name}` : 'Add Developer'}
        subtitle="Directory entry for client assignment and reporting"
        maxWidth="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
              <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Aisha Rahman" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Email *</label>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="dev@company.com" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Phone</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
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
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Skills (comma separated)</label>
            <input value={skills} onChange={(e) => setSkills(e.target.value)} placeholder="Next.js, Node.js, MongoDB" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Avatar URL (optional)</label>
              <input value={avatarUrl} onChange={(e) => setAvatarUrl(e.target.value)} placeholder="https://…" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Display Order</label>
              <input type="number" min="1" value={order} onChange={(e) => setOrder(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
            </div>
          </div>
          {editing && (
            <label className="flex items-center gap-2 text-slate-700 cursor-pointer p-3 rounded-xl bg-slate-50 border border-slate-200">
              <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="rounded border-slate-300" />
              <span>Active (available for new client assignments)</span>
            </label>
          )}
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer">Cancel</button>
            <button type="submit" disabled={busy} className="px-5 py-2 rounded-xl font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 cursor-pointer">
              {busy ? 'Saving…' : editing ? 'Save Developer' : 'Add Developer'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
