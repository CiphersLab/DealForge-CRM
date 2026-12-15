'use client';

import React, { useState } from 'react';
import { useCRM } from '../../context/CRMContext';
import { LeadStatus, SystemStageKey } from '../../types/crm';
import { STAGE_KEY_LABELS, SYSTEM_STAGE_KEYS } from '@/lib/stage-keys';
import { Modal } from '../common/Modal';
import { Plus, Edit2, Trash2, ArrowUp, ArrowDown, Lock, Layers } from 'lucide-react';

const COLOR_OPTIONS = [
  { value: 'bg-blue-500/10 text-blue-600 border-blue-200', label: 'Blue' },
  { value: 'bg-indigo-500/10 text-indigo-600 border-indigo-200', label: 'Indigo' },
  { value: 'bg-sky-500/10 text-sky-600 border-sky-200', label: 'Sky' },
  { value: 'bg-purple-500/10 text-purple-600 border-purple-200', label: 'Purple' },
  { value: 'bg-amber-500/10 text-amber-600 border-amber-200', label: 'Amber' },
  { value: 'bg-orange-500/10 text-orange-600 border-orange-200', label: 'Orange' },
  { value: 'bg-teal-500/10 text-teal-600 border-teal-200', label: 'Teal' },
  { value: 'bg-yellow-500/10 text-yellow-700 border-yellow-200', label: 'Yellow' },
  { value: 'bg-emerald-500/10 text-emerald-600 border-emerald-200', label: 'Emerald' },
  { value: 'bg-rose-500/10 text-rose-600 border-rose-200', label: 'Rose' },
  { value: 'bg-slate-500/10 text-slate-600 border-slate-200', label: 'Slate' },
  { value: 'bg-gray-500/10 text-gray-600 border-gray-200', label: 'Gray' },
];

export const LeadStatusesSettings: React.FC = () => {
  const { leadStatuses, leads, saveLeadStatus, deleteLeadStatus } = useCRM();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<LeadStatus | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(COLOR_OPTIONS[1].value);
  const [stageOrder, setStageOrder] = useState('1');
  const [isWon, setIsWon] = useState(false);
  const [isLost, setIsLost] = useState(false);
  const [isClosed, setIsClosed] = useState(false);
  const [isDefault, setIsDefault] = useState(false);
  const [showInKanban, setShowInKanban] = useState(true);
  const [systemKey, setSystemKey] = useState<string>('');
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);

  const sorted = [...leadStatuses].sort((a, b) => a.stageOrder - b.stageOrder);
  const usageOf = (id: string) => leads.filter((l) => l.statusId === id && !l.archived).length;

  const openAdd = () => {
    setEditing(null);
    setName('');
    setCode('');
    setDescription('');
    setColor(COLOR_OPTIONS[1].value);
    setStageOrder(String(sorted.length + 1));
    setIsWon(false);
    setIsLost(false);
    setIsClosed(false);
    setIsDefault(false);
    setShowInKanban(true);
    setSystemKey('');
    setActive(true);
    setModalOpen(true);
  };

  const openEdit = (st: LeadStatus) => {
    setEditing(st);
    setName(st.name);
    setCode(st.code);
    setDescription(st.description || '');
    setColor(st.color);
    setStageOrder(String(st.stageOrder));
    setIsWon(st.isWon);
    setIsLost(st.isLost);
    setIsClosed(st.isClosed);
    setIsDefault(st.isDefault);
    setShowInKanban(st.showInKanban !== false);
    setSystemKey(st.systemKey || '');
    setActive(st.active);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    await saveLeadStatus({
      ...(editing ? { id: editing.id } : {}),
      name: name.trim(),
      code: code.trim() || undefined,
      description,
      color,
      stageOrder: Number(stageOrder) || 1,
      isWon,
      isLost,
      isClosed: isClosed || isWon || isLost,
      isDefault,
      showInKanban,
      systemKey: systemKey ? (systemKey as SystemStageKey) : null,
      active,
    } as Partial<LeadStatus>);
    setBusy(false);
    setModalOpen(false);
  };

  const handleDelete = async (st: LeadStatus) => {
    if (!window.confirm(`Delete stage "${st.name}"? This is only allowed when no leads use it.`)) return;
    setBusy(true);
    await deleteLeadStatus(st.id);
    setBusy(false);
  };

  const moveStage = async (st: LeadStatus, direction: -1 | 1) => {
    const idx = sorted.findIndex((s) => s.id === st.id);
    const target = sorted[idx + direction];
    if (!target) return;
    setBusy(true);
    await saveLeadStatus({ id: st.id, stageOrder: target.stageOrder });
    await saveLeadStatus({ id: target.id, stageOrder: st.stageOrder });
    setBusy(false);
  };

  const editingUsage = editing ? usageOf(editing.id) : 0;
  const protectsRole = Boolean(editing && (editing.systemKey || editing.isDefault));
  const disableDeactivate = Boolean(editing && (protectsRole || editingUsage > 0));

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black text-slate-900 tracking-tight">Lead Stages</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Dynamic pipeline stages with automation roles. In-use, default or role-mapped stages cannot be deleted or disabled.
          </p>
        </div>
        <button
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs transition-colors cursor-pointer self-start"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Stage</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs divide-y divide-slate-100">
        {sorted.map((st, index) => {
          const used = usageOf(st.id);
          const protectedStage = Boolean(st.systemKey || st.isDefault);
          const canDelete = used === 0 && !protectedStage;
          return (
            <div key={st.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="flex flex-col items-center gap-1 shrink-0">
                  <button
                    onClick={() => moveStage(st, -1)}
                    disabled={busy || index === 0}
                    className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded disabled:opacity-25 cursor-pointer"
                    title="Move up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-[10px] font-mono font-bold text-slate-400">{st.stageOrder}</span>
                  <button
                    onClick={() => moveStage(st, 1)}
                    disabled={busy || index === sorted.length - 1}
                    className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded disabled:opacity-25 cursor-pointer"
                    title="Move down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-xs font-bold ${st.color}`}>
                      {st.name}
                    </span>
                    {st.isDefault && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                        Default stage
                      </span>
                    )}
                    {st.systemKey && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200 inline-flex items-center gap-1">
                        <Lock className="w-2.5 h-2.5" />
                        {STAGE_KEY_LABELS[st.systemKey] || st.systemKey}
                      </span>
                    )}
                    {st.isWon && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">Won</span>}
                    {st.isLost && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">Lost</span>}
                    {st.isClosed && !st.isWon && !st.isLost && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">Closed</span>}
                    {!st.showInKanban && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200">Hidden in Kanban</span>}
                    {!st.active && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">Inactive</span>}
                  </div>
                  {st.description && <p className="text-[11px] text-slate-500 mt-1">{st.description}</p>}
                  <p className="text-[11px] text-slate-400 mt-1 font-mono">
                    {st.code} · {used} lead(s) currently in this stage
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-auto">
                <button
                  onClick={() => openEdit(st)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 border border-slate-200 cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5" /> Edit
                </button>
                <button
                  onClick={() => handleDelete(st)}
                  disabled={busy || !canDelete}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 border border-rose-200 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                  title={
                    protectedStage
                      ? 'Protected stage — reassign default/automation role before deleting'
                      : used > 0
                        ? `In use by ${used} lead(s) — move leads first`
                        : 'Delete stage'
                  }
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-[11px] text-slate-600 leading-relaxed flex gap-2">
        <Layers className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
        <span>
          Automation roles can be transferred to another stage from the Edit dialog (for example, set another stage as default or assign it the “Deal won” role). A stage that still has leads cannot be deactivated or deleted — move those leads to another stage first.
        </span>
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Stage: ${editing.name}` : 'Add Lead Stage'}
        subtitle="Configure display, flags and automation role"
        maxWidth="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Stage Name *</label>
              <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. QUALIFIED" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Code (optional)</label>
              <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Auto from name" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 uppercase" />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Description</label>
            <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What this stage means" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Color</label>
              <select value={color} onChange={(e) => setColor(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 bg-white">
                {COLOR_OPTIONS.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Stage Order</label>
              <input type="number" min="1" value={stageOrder} onChange={(e) => setStageOrder(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Automation Role</label>
            <select
              value={systemKey}
              onChange={(e) => setSystemKey(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 bg-white"
            >
              {!editing?.systemKey && <option value="">None (custom stage)</option>}
              {SYSTEM_STAGE_KEYS.map((key) => (
                <option key={key} value={key}>{STAGE_KEY_LABELS[key]}</option>
              ))}
            </select>
            <p className="text-[10px] text-slate-500 mt-1">
              Selecting a role already used by another stage transfers it from that stage. Roles drive automatic transitions.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
            <label className={`flex items-center gap-2 ${editing?.isDefault ? 'text-slate-400' : 'text-slate-700 cursor-pointer'}`}>
              <input
                type="checkbox"
                checked={editing?.isDefault ? true : isDefault}
                disabled={Boolean(editing?.isDefault)}
                onChange={(e) => setIsDefault(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Default stage for new leads</span>
            </label>
            <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
              <input type="checkbox" checked={showInKanban} onChange={(e) => setShowInKanban(e.target.checked)} className="rounded border-slate-300" />
              <span>Show in Kanban</span>
            </label>
            <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
              <input type="checkbox" checked={isWon} onChange={(e) => { setIsWon(e.target.checked); if (e.target.checked) { setIsLost(false); setIsClosed(true); } }} className="rounded border-slate-300" />
              <span>Won stage (counts as revenue)</span>
            </label>
            <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
              <input type="checkbox" checked={isLost} onChange={(e) => { setIsLost(e.target.checked); if (e.target.checked) { setIsWon(false); setIsClosed(true); } }} className="rounded border-slate-300" />
              <span>Lost stage</span>
            </label>
            <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
              <input type="checkbox" checked={isClosed || isWon || isLost} disabled={isWon || isLost} onChange={(e) => setIsClosed(e.target.checked)} className="rounded border-slate-300" />
              <span>Closed stage</span>
            </label>
            {editing && (
              <label className={`flex items-center gap-2 ${disableDeactivate ? 'text-slate-400' : 'text-slate-700 cursor-pointer'}`} title={disableDeactivate ? 'Reassign role/default and move leads before deactivating' : ''}>
                <input
                  type="checkbox"
                  checked={active}
                  disabled={disableDeactivate}
                  onChange={(e) => setActive(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>Active</span>
              </label>
            )}
          </div>
          {editing && disableDeactivate && (
            <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
              {protectsRole
                ? 'This stage holds the default role or an automation role and cannot be deactivated. Reassign the role to another stage first.'
                : `This stage has ${editingUsage} lead(s) and cannot be deactivated. Move those leads to another stage first.`}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="px-5 py-2 rounded-xl font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 cursor-pointer">
              {busy ? 'Saving…' : editing ? 'Save Stage' : 'Add Stage'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
