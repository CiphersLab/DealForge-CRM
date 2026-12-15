'use client';

import React, { useState } from 'react';
import { useCRM } from '../../context/CRMContext';
import { Modal } from '../common/Modal';
import { LeadPriority } from '../../types/crm';
import { Sparkles } from 'lucide-react';

export const AddLeadModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onLeadCreated?: (leadId: string) => void;
}> = ({ isOpen, onClose, onLeadCreated }) => {
  const { countries, services, channelSources, leadStatuses, users, brands, developers, createLead, currentUser } = useCRM();
  const activeSourceChannels = channelSources.filter((c) => c.active);
  const activeBrands = brands.filter((b) => b.active);
  const activeDevelopers = developers.filter((d) => d.active);
  const activeStages = leadStatuses.filter((st) => st.active);
  const defaultStage = activeStages.find((st) => st.isDefault) || activeStages[0];

  // Form State
  const [clientName, setClientName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [countryId, setCountryId] = useState(countries[0]?.id || 'country-usa');
  const [city, setCity] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [timezone, setTimezone] = useState('EST (UTC-5)');

  const [leadTitle, setLeadTitle] = useState('');
  const [serviceId, setServiceId] = useState(services[0]?.id || 'srv-webapp');
  const [sourceId, setSourceId] = useState(activeSourceChannels[0]?.id || '');
  const [brandId, setBrandId] = useState(activeBrands.find((b) => b.isDefault)?.id || activeBrands[0]?.id || '');
  const [developerId, setDeveloperId] = useState(activeDevelopers[0]?.id || '');
  const [assignedToId, setAssignedToId] = useState(currentUser.id);
  const [statusId, setStatusId] = useState(defaultStage?.id || '');
  const [priority, setPriority] = useState<LeadPriority>('MEDIUM');
  const [expectedValue, setExpectedValue] = useState('8500');
  const [currency, setCurrency] = useState('USD');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || !clientName.trim()) return;

    const newLead = await createLead(
      {
        title: leadTitle || `${companyName} - Project Scope`,
        serviceId,
        sourceId,
        brandId,
        assignedToId,
        statusId,
        priority,
        expectedValue: Number(expectedValue) || 5000,
        currency,
        description,
        notes,
      },
      {
        name: clientName,
        companyName,
        countryId,
        brandId,
        developerId: developerId || undefined,
        sourceId,
        city: city || 'Headquarters',
        timezone,
        email: email || `${clientName.toLowerCase().replace(/\s+/g, '.')}@${companyName.toLowerCase().replace(/\s+/g, '')}.com`,
        phone: phone || '+1 555-0199',
        whatsapp: whatsapp || phone || '+1 555-0199',
        preferredLanguage: 'English',
        notes,
      }
    );

    if (!newLead) return;

    onClose();
    if (onLeadCreated) onLeadCreated(newLead.id);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create New Sales Lead"
      subtitle="Register an inbound prospect, client company details, and expected contract value"
      maxWidth="3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Client & Company Information */}
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-600 mb-3 flex items-center gap-1.5">
            <span>1. Client & Company Profile</span>
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Company Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Apex Dynamics Ltd"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Contact Person Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Rachel Sterling"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Country / Region</label>
              <select
                value={countryId}
                onChange={(e) => setCountryId(e.target.value)}
                className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              >
                {countries.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.flag} {c.name} ({c.preferredLanguage})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">City & Timezone</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="e.g. London"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
                <input
                  type="text"
                  placeholder="e.g. GMT"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Client Email</label>
              <input
                type="email"
                placeholder="client@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone / WhatsApp</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Phone: +1 555-0100"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
                <input
                  type="text"
                  placeholder="WhatsApp: +1 555-0100"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Lead Scope & Commercials */}
        <div className="border-t border-slate-100 pt-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-600 mb-3">
            2. Deal Parameters & Pipeline Attributes
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Lead / Project Title</label>
              <input
                type="text"
                placeholder="e.g. Modern Full-Stack Customer Portal & Payment Engine"
                value={leadTitle}
                onChange={(e) => setLeadTitle(e.target.value)}
                className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Service Type</label>
              <select
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              >
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                    {s.basePrice !== null && s.basePrice !== undefined ? ` (Base: $${s.basePrice.toLocaleString()})` : ' (On request)'}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Source / Channel</label>
              <select
                value={sourceId}
                onChange={(e) => setSourceId(e.target.value)}
                className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              >
                {activeSourceChannels.length === 0 && <option value="">No channels/sources configured</option>}
                {activeSourceChannels.map((src) => (
                  <option key={src.id} value={src.id}>
                    {src.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Brand / Business</label>
              <select
                value={brandId}
                onChange={(e) => setBrandId(e.target.value)}
                className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              >
                {activeBrands.length === 0 && <option value="">No brands configured</option>}
                {activeBrands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Assigned Developer</label>
              <select
                value={developerId}
                onChange={(e) => setDeveloperId(e.target.value)}
                className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">Unassigned</option>
                {activeDevelopers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Assigned Salesperson</label>
              <select
                value={assignedToId}
                onChange={(e) => setAssignedToId(e.target.value)}
                className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.role})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Pipeline Stage</label>
              <select
                value={statusId}
                onChange={(e) => setStatusId(e.target.value)}
                className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              >
                {activeStages.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                    {st.isDefault ? ' (default)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as LeadPriority)}
                className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Expected Contract Value</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  value={expectedValue}
                  onChange={(e) => setExpectedValue(e.target.value)}
                  className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 font-bold"
                />
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="text-xs rounded-xl border border-slate-200 px-2 py-2 text-slate-900 bg-slate-50 font-semibold"
                >
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                  <option value="GBP">GBP</option>
                </select>
              </div>
            </div>
          </div>

          <div className="mt-4">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description & Key Requirements</label>
            <textarea
              rows={2}
              placeholder="Brief description of client needs, core modules, timeline constraints..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full text-xs rounded-xl border border-slate-200 p-3 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Create & Open Lead</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
