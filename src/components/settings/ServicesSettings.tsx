'use client';

import React, { useState } from 'react';
import { useCRM } from '../../context/CRMContext';
import { ServiceType } from '../../types/crm';
import { Modal } from '../common/Modal';
import { Briefcase, Plus, Edit2, DollarSign } from 'lucide-react';

export const ServicesSettings: React.FC = () => {
  const { services, saveService } = useCRM();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<ServiceType | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [basePrice, setBasePrice] = useState('');

  const handleOpenAdd = () => {
    setEditingService(null);
    setName('');
    setDescription('');
    setBasePrice('');
    setModalOpen(true);
  };

  const handleOpenEdit = (s: ServiceType) => {
    setEditingService(s);
    setName(s.name);
    setDescription(s.description);
    setBasePrice(s.basePrice === null || s.basePrice === undefined ? '' : String(s.basePrice));
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveService({
      id: editingService ? editingService.id : undefined,
      name,
      description,
      basePrice: basePrice.trim() === '' || !Number.isFinite(Number(basePrice)) ? null : Number(basePrice),
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black text-slate-900 tracking-tight">Service Catalog & Offerings</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure sellable service lines, standard project base rates, and deal attributes
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Service</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {services.map((srv) => (
          <div
            key={srv.id}
            className="p-5 bg-white rounded-2xl border border-slate-200 shadow-2xs hover:shadow-xs transition-all space-y-3 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-sm font-bold text-slate-900">{srv.name}</h3>
                <span className="font-mono text-xs font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded">
                  {srv.code}
                </span>
              </div>

              <p className="text-xs text-slate-500 mt-1 leading-relaxed">{srv.description}</p>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Base Investment</span>
                <span className="text-sm font-extrabold text-slate-900">
                  {srv.basePrice === null || srv.basePrice === undefined
                    ? 'On request'
                    : `$${srv.basePrice.toLocaleString()} USD`}
                </span>
              </div>

              <button
                onClick={() => handleOpenEdit(srv)}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingService ? `Edit Service: ${editingService.name}` : 'Create New Service Offering'}
        subtitle="Specify service details and an optional base estimate for proposals"
        maxWidth="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Service Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Base Price ($) — optional</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={basePrice}
              onChange={(e) => setBasePrice(e.target.value)}
              placeholder="Leave blank if pricing is on request"
              className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-slate-900 font-bold"
            />
            <p className="text-[10px] text-slate-400 mt-1">Optional — leave blank to show “On request” instead of a fixed base price.</p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full text-xs rounded-xl border border-slate-200 p-2.5 text-slate-900"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs cursor-pointer"
            >
              Save Service
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
