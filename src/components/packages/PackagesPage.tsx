'use client';

import React, { useState } from 'react';
import { useCRM } from '../../context/CRMContext';
import { Package } from '../../types/crm';
import { Modal } from '../common/Modal';
import {
  Plus,
  Edit2,
  Check,
  Trash2,
  Clock,
} from 'lucide-react';

export const PackagesPage: React.FC = () => {
  const { packages, createPackage, updatePackage, deletePackage, currentUser, can } = useCRM();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPkg, setEditingPkg] = useState<Package | null>(null);

  // Form State
  const [name, setName] = useState('');
  const [tier, setTier] = useState<Package['tier']>('PROFESSIONAL');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('8500');
  const [currency, setCurrency] = useState('USD');
  const [deliveryDays, setDeliveryDays] = useState('30');
  const [featuresText, setFeaturesText] = useState('');
  const [terms, setTerms] = useState('');
  const [badge, setBadge] = useState('');

  const isAdmin = can('packages:manage');

  const handleOpenAdd = () => {
    setEditingPkg(null);
    setName('');
    setTier('PROFESSIONAL');
    setDescription('');
    setPrice('8500');
    setCurrency('USD');
    setDeliveryDays('30');
    setFeaturesText('Responsive layout\nUser authentication\nAdmin dashboard\n30-day warranty');
    setTerms('50% deposit, 50% upon final sign-off.');
    setBadge('Popular');
    setModalOpen(true);
  };

  const handleOpenEdit = (pkg: Package) => {
    setEditingPkg(pkg);
    setName(pkg.name);
    setTier(pkg.tier);
    setDescription(pkg.description);
    setPrice(String(pkg.price));
    setCurrency(pkg.currency);
    setDeliveryDays(String(pkg.deliveryDays));
    setFeaturesText(pkg.features.join('\n'));
    setTerms(pkg.terms);
    setBadge(pkg.badge || '');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const features = featuresText
      .split('\n')
      .map((f) => f.trim())
      .filter(Boolean);

    if (editingPkg) {
      updatePackage(editingPkg.id, {
        name,
        tier,
        description,
        price: Number(price) || 0,
        currency,
        deliveryDays: Number(deliveryDays) || 30,
        features,
        terms,
        badge,
      });
    } else {
      createPackage({
        name,
        tier,
        description,
        price: Number(price) || 0,
        currency,
        deliveryDays: Number(deliveryDays) || 30,
        features,
        terms,
        badge,
      });
    }

    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Service Packages & Catalog</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Pre-packaged solution offerings, feature deliverables, and delivery turnarounds
          </p>
        </div>

        {isAdmin && (
          <button
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg shadow-xs transition-colors cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Package</span>
          </button>
        )}
      </div>

      {/* Package Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {packages.map((pkg) => (
          <div
            key={pkg.id}
            className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden flex flex-col justify-between hover:border-slate-300 transition-colors"
          >
            {/* Card Content */}
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                  {pkg.tier}
                </span>
                {pkg.badge && (
                  <span className="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200/60 px-2 py-0.5 rounded-md">
                    {pkg.badge}
                  </span>
                )}
              </div>

              <div>
                <h3 className="text-base font-bold text-slate-900">{pkg.name}</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">{pkg.description}</p>
              </div>

              {/* Price & Turnaround */}
              <div className="pt-3 border-t border-slate-100 flex items-baseline justify-between">
                <div>
                  <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
                    ${pkg.price.toLocaleString()}
                  </span>
                  <span className="text-xs text-slate-400 ml-1 font-mono">{pkg.currency}</span>
                </div>
                <span className="text-xs text-slate-500 flex items-center gap-1 font-medium">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  <span>{pkg.deliveryDays} Days</span>
                </span>
              </div>

              {/* Features List */}
              <div className="space-y-2 pt-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Included Scope</p>
                <ul className="space-y-1.5 text-xs text-slate-700">
                  {pkg.features.map((feat, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Card Footer (Admin Edit controls) */}
            <div className="p-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-[11px] text-slate-500 truncate max-w-[200px]">{pkg.terms}</span>
              {isAdmin && (
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => handleOpenEdit(pkg)}
                    className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 rounded-md cursor-pointer transition-colors"
                    title="Edit Package"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => deletePackage(pkg.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md cursor-pointer transition-colors"
                    title="Delete Package"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Package Edit/Create Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingPkg ? `Edit Package: ${editingPkg.name}` : 'Create Commercial Package Tier'}
        subtitle="Configure deliverable tiers, features, pricing, and turnaround SLAs"
        maxWidth="2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Package Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Growth Accelerator"
                className="w-full text-xs rounded-lg border border-slate-200 px-3 py-2 text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tier</label>
              <select
                value={tier}
                onChange={(e) => setTier(e.target.value as any)}
                className="w-full text-xs rounded-lg border border-slate-200 px-3 py-2 text-slate-900 bg-white"
              >
                <option value="STARTER">STARTER</option>
                <option value="PROFESSIONAL">PROFESSIONAL</option>
                <option value="ENTERPRISE">ENTERPRISE</option>
                <option value="CUSTOM">CUSTOM</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short value proposition of the tier..."
              className="w-full text-xs rounded-lg border border-slate-200 px-3 py-2 text-slate-900"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Price (USD)</label>
              <input
                type="number"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full text-xs rounded-lg border border-slate-200 px-3 py-2 text-slate-900 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Delivery SLA (Days)</label>
              <input
                type="number"
                required
                value={deliveryDays}
                onChange={(e) => setDeliveryDays(e.target.value)}
                className="w-full text-xs rounded-lg border border-slate-200 px-3 py-2 text-slate-900 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Highlight Badge</label>
              <input
                type="text"
                value={badge}
                onChange={(e) => setBadge(e.target.value)}
                placeholder="e.g. Most Popular"
                className="w-full text-xs rounded-lg border border-slate-200 px-3 py-2 text-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Features (One per line)</label>
            <textarea
              rows={4}
              required
              value={featuresText}
              onChange={(e) => setFeaturesText(e.target.value)}
              className="w-full text-xs rounded-lg border border-slate-200 px-3 py-2 text-slate-900 font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Terms</label>
            <input
              type="text"
              value={terms}
              onChange={(e) => setTerms(e.target.value)}
              placeholder="e.g. 50% deposit, 50% upon delivery."
              className="w-full text-xs rounded-lg border border-slate-200 px-3 py-2 text-slate-900"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg shadow-xs cursor-pointer"
            >
              {editingPkg ? 'Save Changes' : 'Create Package'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
