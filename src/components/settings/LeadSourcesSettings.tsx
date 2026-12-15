'use client';

import React, { useState } from 'react';
import { useCRM } from '../../context/CRMContext';
import { ChannelSource } from '../../types/crm';
import { Modal } from '../common/Modal';
import { Share2, Plus, Edit2, Trash2, MessageSquare } from 'lucide-react';

const COLOR_OPTIONS = [
  'bg-indigo-500',
  'bg-emerald-500',
  'bg-sky-500',
  'bg-amber-500',
  'bg-rose-500',
  'bg-purple-500',
  'bg-teal-500',
  'bg-pink-500',
  'bg-fuchsia-500',
  'bg-orange-500',
  'bg-blue-500',
  'bg-slate-500',
];

const ICON_OPTIONS = ['Globe', 'MessageCircle', 'Mail', 'Phone', 'Video', 'Share2', 'Users', 'Layout', 'Inbox', 'Compass', 'Camera'];

export const LeadSourcesSettings: React.FC = () => {
  const {
    channelSources,
    brands,
    leads,
    clients,
    conversations,
    messages,
    followUps,
    saveChannelSource,
    deleteChannelSource,
  } = useCRM();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ChannelSource | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [icon, setIcon] = useState('Globe');
  const [color, setColor] = useState('bg-indigo-500');
  const [canBeChannel, setCanBeChannel] = useState(false);
  const [brandId, setBrandId] = useState('');
  const [order, setOrder] = useState('1');
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);

  const usageOf = (id: string) =>
    leads.filter((l) => l.sourceId === id).length +
    clients.filter((c) => c.sourceId === id).length +
    conversations.filter((c) => c.channelId === id).length +
    messages.filter((m) => m.channelId === id).length +
    followUps.filter((f) => f.channelId === id).length;

  const sorted = [...channelSources].sort((a, b) => a.order - b.order);
  const activeSources = channelSources.filter((c) => c.active);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setCode('');
    setIcon('Globe');
    setColor('bg-indigo-500');
    setCanBeChannel(false);
    setBrandId('');
    setOrder(String(sorted.length + 1));
    setActive(true);
    setModalOpen(true);
  };

  const openEdit = (src: ChannelSource) => {
    setEditing(src);
    setName(src.name);
    setCode(src.code);
    setIcon(src.icon || 'Globe');
    setColor(src.color || 'bg-indigo-500');
    setCanBeChannel(src.canBeChannel);
    setBrandId(src.brandId || '');
    setOrder(String(src.order ?? 1));
    setActive(src.active);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    await saveChannelSource({
      ...(editing ? { id: editing.id } : {}),
      name: name.trim(),
      code: code.trim() || undefined,
      icon,
      color,
      canBeChannel,
      brandId: brandId || null,
      order: Number(order) || 1,
      active,
    } as Partial<ChannelSource>);
    setBusy(false);
    setModalOpen(false);
  };

  const handleDelete = async (src: ChannelSource) => {
    if (!window.confirm(`Delete "${src.name}"? This is only allowed when it is not in use.`)) return;
    setBusy(true);
    await deleteChannelSource(src.id);
    setBusy(false);
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black text-slate-900 tracking-tight">Channels &amp; Sources</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            One dynamic catalog used for the Lead/Client Source-Channel dropdown and for message, follow-up and conversation channels.
          </p>
        </div>
        <button
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs transition-colors cursor-pointer self-start"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Channel / Source</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {sorted.map((src) => {
          const used = usageOf(src.id);
          const brand = brands.find((b) => b.id === src.brandId);
          return (
            <div key={src.id} className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`w-9 h-9 rounded-xl ${src.color || 'bg-slate-500'} text-white flex items-center justify-center shrink-0 font-bold text-xs`}>
                    {src.name.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-slate-900 truncate">{src.name}</h3>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${src.active ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-500 border-slate-200'}`}>
                        {src.active ? 'Active' : 'Inactive'}
                      </span>
                      {src.canBeChannel && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 inline-flex items-center gap-1">
                          <MessageSquare className="w-2.5 h-2.5" /> Can be channel
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                      {src.code} · order {src.order} {brand ? `· ${brand.name}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button onClick={() => openEdit(src)} className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer" title="Edit">
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(src)}
                    disabled={busy || used > 0}
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                    title={used > 0 ? `In use by ${used} record(s)` : 'Delete'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-100">
                <span>{used > 0 ? `In use by ${used} record(s)` : 'Not used yet'}</span>
                <span className="capitalize">{src.canBeChannel ? 'Source / Channel' : 'Source only'}</span>
              </div>
            </div>
          );
        })}
        {sorted.length === 0 && (
          <div className="md:col-span-2 p-10 text-center text-sm text-slate-400 bg-white rounded-2xl border border-dashed border-slate-300">
            No channels/sources yet. Add your first one.
          </div>
        )}
      </div>

      {/* Preview of Lead/Client dropdown */}
      <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-xs">
        <p className="font-bold text-slate-800 mb-2">Lead / Client “Source / Channel” dropdown shows all active entries:</p>
        <div className="flex flex-wrap gap-1.5">
          {activeSources.map((src) => (
            <span key={src.id} className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700">
              {src.name}
            </span>
          ))}
        </div>
        <p className="text-[11px] text-slate-500 mt-2">
          Messaging, follow-up and conversation channel pickers only show active entries marked “Can be channel”.
        </p>
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Channel / Source: ${editing.name}` : 'Add Channel / Source'}
        subtitle="Configured entries appear in the Lead/Client Source-Channel dropdown; channel-enabled entries also appear in messaging."
        maxWidth="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Name *</label>
              <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Instagram, WhatsApp" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Code (optional)</label>
              <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Auto from name" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 uppercase" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Icon</label>
              <select value={icon} onChange={(e) => setIcon(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 bg-white">
                {ICON_OPTIONS.map((ic) => (
                  <option key={ic} value={ic}>{ic}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Color</label>
              <div className="flex items-center gap-2">
                <span className={`w-7 h-7 rounded-lg ${color}`} />
                <select value={color} onChange={(e) => setColor(e.target.value)} className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-slate-900 bg-white">
                  {COLOR_OPTIONS.map((c) => (
                    <option key={c} value={c}>{c.replace('bg-', '').replace('-500', '')}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Brand (optional)</label>
              <select value={brandId} onChange={(e) => setBrandId(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 bg-white">
                <option value="">Global (all brands)</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Display Order</label>
              <input type="number" min="1" value={order} onChange={(e) => setOrder(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
            </div>
          </div>
          <div className="space-y-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
            <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
              <input type="checkbox" checked={canBeChannel} onChange={(e) => setCanBeChannel(e.target.checked)} className="rounded border-slate-300" />
              <span>Can be used as a communication channel (messages, follow-ups, conversations)</span>
            </label>
            {editing && (
              <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="rounded border-slate-300" />
                <span>Active (visible in dropdowns)</span>
              </label>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="px-5 py-2 rounded-xl font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 cursor-pointer">
              {busy ? 'Saving…' : editing ? 'Save Changes' : 'Add Channel / Source'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
