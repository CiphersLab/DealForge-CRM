'use client';

import React, { useState } from 'react';
import { useCRM } from '../../context/CRMContext';
import {
  Building,
  User,
  Mail,
  Phone,
  MessageCircle,
  Globe,
  Clock,
  Briefcase,
  DollarSign,
  Calendar,
  Sparkles,
  Edit2,
  Check,
  X,
  Share2,
} from 'lucide-react';

export const LeadInfoPanel: React.FC<{ leadId: string }> = ({ leadId }) => {
  const { leads, clients, countries, services, channelSources, brands, developers, updateClient, updateLead, can } = useCRM();

  const lead = leads.find((l) => l.id === leadId);
  const client = clients.find((c) => c.id === lead?.clientId);
  const country = countries.find((co) => co.id === client?.countryId);
  const service = services.find((s) => s.id === lead?.serviceId);
  const source = channelSources.find((src) => src.id === lead?.sourceId);
  const brand = brands.find((b) => b.id === (lead?.brandId || client?.brandId));
  const developer = developers.find((d) => d.id === client?.developerId);
  const activeSources = channelSources.filter((c) => c.active);
  const activeBrands = brands.filter((b) => b.active);
  const activeDevelopers = developers.filter((d) => d.active);

  const [isEditing, setIsEditing] = useState(false);
  const [editedName, setEditedName] = useState(client?.name || '');
  const [editedCompany, setEditedCompany] = useState(client?.companyName || '');
  const [editedEmail, setEditedEmail] = useState(client?.email || '');
  const [editedPhone, setEditedPhone] = useState(client?.phone || '');
  const [editedWhatsapp, setEditedWhatsapp] = useState(client?.whatsapp || '');
  const [editedCity, setEditedCity] = useState(client?.city || '');
  const [editedValue, setEditedValue] = useState(String(lead?.expectedValue || 5000));
  const [editedNotes, setEditedNotes] = useState(lead?.notes || client?.notes || '');
  const [editedSourceId, setEditedSourceId] = useState(lead?.sourceId || '');
  const [editedBrandId, setEditedBrandId] = useState(lead?.brandId || client?.brandId || '');
  const [editedDeveloperId, setEditedDeveloperId] = useState(client?.developerId || '');

  if (!lead || !client) return null;

  const handleSave = () => {
    updateClient(client.id, {
      name: editedName,
      companyName: editedCompany,
      email: editedEmail,
      phone: editedPhone,
      whatsapp: editedWhatsapp,
      city: editedCity,
      notes: editedNotes,
      sourceId: editedSourceId,
      brandId: editedBrandId,
      developerId: editedDeveloperId,
    });

    updateLead(lead.id, {
      expectedValue: Number(editedValue) || lead.expectedValue,
      notes: editedNotes,
      sourceId: editedSourceId || lead.sourceId,
      brandId: editedBrandId,
    });

    setIsEditing(false);
  };

  return (
    <div className="space-y-4">
      {/* Client Overview Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Building className="w-4 h-4 text-indigo-600" />
            Client & Organization
          </h3>
          {can('leads:update') && (
          <button
            onClick={() => {
              if (isEditing) {
                handleSave();
              } else {
                setEditedName(client.name);
                setEditedCompany(client.companyName);
                setEditedEmail(client.email);
                setEditedPhone(client.phone);
                setEditedWhatsapp(client.whatsapp);
                setEditedCity(client.city);
                setEditedValue(String(lead.expectedValue || 5000));
                setEditedNotes(lead.notes || client.notes || '');
                setEditedSourceId(lead.sourceId || '');
                setEditedBrandId(lead.brandId || client.brandId || '');
                setEditedDeveloperId(client.developerId || '');
                setIsEditing(true);
              }
            }}
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
          >
            {isEditing ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-700 font-bold">Save Changes</span>
              </>
            ) : (
              <>
                <Edit2 className="w-3.5 h-3.5" />
                <span>Edit Info</span>
              </>
            )}
          </button>
          )}
        </div>

        {/* Fields */}
        <div className="space-y-3 text-xs">
          {/* Company Name */}
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Company</span>
            {isEditing ? (
              <input
                type="text"
                value={editedCompany}
                onChange={(e) => setEditedCompany(e.target.value)}
                className="w-full mt-1 px-2.5 py-1.5 rounded-lg border border-slate-200 font-bold text-slate-900"
              />
            ) : (
              <p className="font-bold text-slate-900 mt-0.5">{client.companyName}</p>
            )}
          </div>

          {/* Contact Person */}
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Primary Contact</span>
            {isEditing ? (
              <input
                type="text"
                value={editedName}
                onChange={(e) => setEditedName(e.target.value)}
                className="w-full mt-1 px-2.5 py-1.5 rounded-lg border border-slate-200 font-medium text-slate-900"
              />
            ) : (
              <p className="font-semibold text-slate-800 mt-0.5 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-slate-400" />
                {client.name}
              </p>
            )}
          </div>

          {/* Email */}
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Email Address</span>
            {isEditing ? (
              <input
                type="email"
                value={editedEmail}
                onChange={(e) => setEditedEmail(e.target.value)}
                className="w-full mt-1 px-2.5 py-1.5 rounded-lg border border-slate-200 font-medium text-slate-900"
              />
            ) : (
              <a
                href={`mailto:${client.email}`}
                className="font-medium text-indigo-600 hover:underline mt-0.5 flex items-center gap-1.5"
              >
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                {client.email}
              </a>
            )}
          </div>

          {/* Phone & WhatsApp */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Phone</span>
              {isEditing ? (
                <input
                  type="text"
                  value={editedPhone}
                  onChange={(e) => setEditedPhone(e.target.value)}
                  className="w-full mt-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                />
              ) : (
                <p className="font-medium text-slate-700 mt-0.5 flex items-center gap-1">
                  <Phone className="w-3 h-3 text-slate-400" />
                  {client.phone}
                </p>
              )}
            </div>

            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">WhatsApp</span>
              {isEditing ? (
                <input
                  type="text"
                  value={editedWhatsapp}
                  onChange={(e) => setEditedWhatsapp(e.target.value)}
                  className="w-full mt-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                />
              ) : (
                <p className="font-medium text-slate-700 mt-0.5 flex items-center gap-1">
                  <MessageCircle className="w-3 h-3 text-emerald-600" />
                  {client.whatsapp}
                </p>
              )}
            </div>
          </div>

          {/* City & Timezone */}
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Location & Timezone</span>
            <p className="font-medium text-slate-700 mt-0.5 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              {client.city}, {country?.name} ({client.timezone})
            </p>
          </div>

          {/* Source/Channel, Brand, Developer */}
          <div className="grid grid-cols-1 gap-2.5 pt-2 border-t border-slate-100">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Source / Channel</span>
              {isEditing ? (
                <select
                  value={editedSourceId}
                  onChange={(e) => setEditedSourceId(e.target.value)}
                  className="w-full mt-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white text-slate-900"
                >
                  {activeSources.map((src) => (
                    <option key={src.id} value={src.id}>{src.name}</option>
                  ))}
                </select>
              ) : (
                <p className="font-medium text-slate-700 mt-0.5">{source?.name || '—'}</p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Brand</span>
                {isEditing ? (
                  <select
                    value={editedBrandId}
                    onChange={(e) => setEditedBrandId(e.target.value)}
                    className="w-full mt-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white text-slate-900"
                  >
                    <option value="">No brand</option>
                    {activeBrands.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                ) : (
                  <p className="font-medium text-slate-700 mt-0.5">{brand?.name || '—'}</p>
                )}
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Developer</span>
                {isEditing ? (
                  <select
                    value={editedDeveloperId}
                    onChange={(e) => setEditedDeveloperId(e.target.value)}
                    className="w-full mt-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white text-slate-900"
                  >
                    <option value="">Unassigned</option>
                    {activeDevelopers.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                ) : (
                  <p className="font-medium text-slate-700 mt-0.5">{developer?.name || 'Unassigned'}</p>
                )}
              </div>
            </div>
          </div>

          {/* Expected Deal Value */}
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Expected Contract Value</span>
            {isEditing ? (
              <div className="flex items-center gap-1 mt-1">
                <span className="text-slate-500 font-bold">$</span>
                <input
                  type="number"
                  value={editedValue}
                  onChange={(e) => setEditedValue(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-bold text-slate-900"
                />
              </div>
            ) : (
              <p className="font-extrabold text-slate-900 text-base mt-0.5">
                ${lead.expectedValue.toLocaleString()} {lead.currency}
              </p>
            )}
          </div>

          {/* Notes */}
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Sales Notes</span>
            {isEditing ? (
              <textarea
                rows={3}
                value={editedNotes}
                onChange={(e) => setEditedNotes(e.target.value)}
                className="w-full mt-1 p-2 rounded-lg border border-slate-200 text-xs"
              />
            ) : (
              <p className="text-slate-600 mt-0.5 bg-slate-50 p-2.5 rounded-xl border border-slate-100 leading-relaxed text-[11px]">
                {lead.notes || client.notes || 'No notes added yet.'}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Country Communication Profile Card (Section 21) */}
      <div className="p-4 bg-gradient-to-br from-indigo-50/60 via-white to-purple-50/40 rounded-2xl border border-indigo-100 shadow-2xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-lg">{country?.flag || '🌐'}</span>
            <div>
              <h4 className="text-xs font-bold text-slate-900">Communication Profile</h4>
              <p className="text-[10px] text-slate-500">{country?.name || 'International'}</p>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800">
            {country?.tone || 'Professional'} / {country?.formality || 'High'} Formality
          </span>
        </div>

        <div className="p-2.5 bg-white/90 rounded-xl border border-indigo-100/80 text-[11px] text-slate-700 leading-relaxed">
          <p className="font-bold text-indigo-950 flex items-center gap-1 mb-1">
            <Sparkles className="w-3 h-3 text-indigo-600" />
            AI Communication Rule:
          </p>
          <p>{country?.communicationGuidelines || 'Use courteous business language and clear timeline milestones.'}</p>
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
          <span>Preferred: {country?.preferredLanguage || 'English'}</span>
          <span>Inbound: {source?.name || 'Direct'}</span>
        </div>
      </div>
    </div>
  );
};
