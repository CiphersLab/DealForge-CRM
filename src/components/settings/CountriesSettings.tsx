'use client';

import React, { useState } from 'react';
import { useCRM } from '../../context/CRMContext';
import { Country } from '../../types/crm';
import { Modal } from '../common/Modal';
import { Globe, Plus, Edit2, Sparkles, Check, BookOpen } from 'lucide-react';

export const CountriesSettings: React.FC = () => {
  const { countries, saveCountry } = useCRM();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCountry, setEditingCountry] = useState<Country | null>(null);

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [flag, setFlag] = useState('🌐');
  const [preferredLanguage, setPreferredLanguage] = useState('English');
  const [tone, setTone] = useState<Country['tone']>('Professional');
  const [formality, setFormality] = useState<Country['formality']>('High');
  const [guidelines, setGuidelines] = useState('');

  const handleOpenEdit = (c: Country) => {
    setEditingCountry(c);
    setName(c.name);
    setCode(c.code);
    setFlag(c.flag);
    setPreferredLanguage(c.preferredLanguage);
    setTone(c.tone);
    setFormality(c.formality);
    setGuidelines(c.communicationGuidelines);
    setModalOpen(true);
  };

  const handleOpenAdd = () => {
    setEditingCountry(null);
    setName('');
    setCode('');
    setFlag('🌐');
    setPreferredLanguage('English');
    setTone('Professional');
    setFormality('Medium');
    setGuidelines('Polite tone, explicit milestone timelines, and structured deliverables.');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveCountry({
      id: editingCountry ? editingCountry.id : undefined,
      name,
      code,
      flag,
      preferredLanguage,
      tone,
      formality,
      communicationGuidelines: guidelines,
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black text-slate-900 tracking-tight">Country Communication Profiles</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure regional cultural etiquette, communication tone, and language guidelines for AI generation
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Country Profile</span>
        </button>
      </div>

      {/* Grid of Countries */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {countries.map((country) => (
          <div
            key={country.id}
            className="p-5 bg-white rounded-2xl border border-slate-200 shadow-2xs hover:shadow-xs transition-all space-y-3 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">{country.flag}</span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{country.name}</h3>
                    <span className="text-[11px] font-mono text-slate-400 font-semibold">{country.code}</span>
                  </div>
                </div>

                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                  {country.tone}
                </span>
              </div>

              <div className="space-y-1.5 text-xs text-slate-600 pt-2 border-t border-slate-100">
                <p>
                  <span className="font-semibold text-slate-700">Language: </span>
                  {country.preferredLanguage}
                </p>
                <p>
                  <span className="font-semibold text-slate-700">Formality Level: </span>
                  {country.formality}
                </p>
              </div>

              <div className="mt-3 p-3 bg-slate-50 rounded-xl border border-slate-100 text-[11px] text-slate-700 leading-relaxed">
                <p className="font-bold text-indigo-900 flex items-center gap-1 mb-1">
                  <Sparkles className="w-3 h-3 text-indigo-600" />
                  AI Prompt Guidelines:
                </p>
                <p>{country.communicationGuidelines}</p>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => handleOpenEdit(country)}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Edit Profile</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Edit/Add Country Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingCountry ? `Edit Profile: ${editingCountry.name}` : 'Add Country Profile'}
        subtitle="Specify cultural rules and communication parameters for AI message generator"
        maxWidth="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Country Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Flag Emoji</label>
              <input
                type="text"
                value={flag}
                onChange={(e) => setFlag(e.target.value)}
                className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-center text-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Code (ISO-2)</label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-slate-900 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Language</label>
              <input
                type="text"
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value)}
                className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Communication Tone</label>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value as any)}
                className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-slate-900"
              >
                <option value="Professional">Professional</option>
                <option value="Polite">Polite</option>
                <option value="Direct">Direct</option>
                <option value="Formal">Formal</option>
                <option value="Friendly">Friendly</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Formality</label>
              <select
                value={formality}
                onChange={(e) => setFormality(e.target.value as any)}
                className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-slate-900"
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Standard">Standard</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">AI Communication Guidelines</label>
            <textarea
              rows={3}
              required
              value={guidelines}
              onChange={(e) => setGuidelines(e.target.value)}
              className="w-full text-xs rounded-xl border border-slate-200 p-2.5 text-slate-900 leading-relaxed font-sans"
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
              Save Profile
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
