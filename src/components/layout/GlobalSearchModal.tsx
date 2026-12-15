'use client';

import React, { useState, useMemo } from 'react';
import { useCRM } from '../../context/CRMContext';
import { Search, X, Building, User, Phone, Mail, ArrowRight } from 'lucide-react';
import { StatusBadge, PriorityBadge } from '../common/StatusBadge';

export const GlobalSearchModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onSelectLead: (leadId: string) => void;
}> = ({ isOpen, onClose, onSelectLead }) => {
  const { leads, clients, services, countries } = useCRM();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    if (!query.trim()) return [];
    const q = query.toLowerCase();

    return leads.filter((lead) => {
      const client = clients.find((c) => c.id === lead.clientId);
      const service = services.find((s) => s.id === lead.serviceId);
      const country = countries.find((co) => co.id === client?.countryId);

      return (
        lead.leadNumber.toLowerCase().includes(q) ||
        lead.title.toLowerCase().includes(q) ||
        client?.name.toLowerCase().includes(q) ||
        client?.companyName.toLowerCase().includes(q) ||
        client?.email.toLowerCase().includes(q) ||
        client?.phone.toLowerCase().includes(q) ||
        client?.whatsapp.toLowerCase().includes(q) ||
        service?.name.toLowerCase().includes(q) ||
        country?.name.toLowerCase().includes(q)
      );
    });
  }, [leads, clients, services, countries, query]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[80vh] animate-in fade-in zoom-in-95 duration-100">
        {/* Search Header Input */}
        <div className="flex items-center px-4 py-3.5 border-b border-slate-100 bg-slate-50/50">
          <Search className="w-5 h-5 text-indigo-600 shrink-0 mr-3" />
          <input
            type="text"
            placeholder="Search by lead ID (#1024), company, client name, email, or service..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
            className="w-full text-sm bg-transparent border-0 focus:outline-hidden text-slate-900 placeholder:text-slate-400"
          />
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Results List */}
        <div className="flex-1 overflow-y-auto p-3 divide-y divide-slate-100">
          {query.trim() === '' ? (
            <div className="p-8 text-center text-xs text-slate-400">
              Type to search leads across the entire database.
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No matching leads found for "{query}".
            </div>
          ) : (
            filtered.map((lead) => {
              const client = clients.find((c) => c.id === lead.clientId);
              const service = services.find((s) => s.id === lead.serviceId);

              return (
                <div
                  key={lead.id}
                  onClick={() => {
                    onSelectLead(lead.id);
                    onClose();
                  }}
                  className="py-3 px-3 hover:bg-indigo-50/40 rounded-xl transition-colors cursor-pointer flex items-center justify-between group"
                >
                  <div className="flex-1 min-w-0 pr-4">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-mono font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md">
                        {lead.leadNumber}
                      </span>
                      <h4 className="text-sm font-bold text-slate-900 truncate">
                        {client?.companyName}
                      </h4>
                      <StatusBadge statusId={lead.statusId} />
                      <PriorityBadge priority={lead.priority} />
                    </div>

                    <p className="text-xs text-slate-600 truncate mb-1.5">{lead.title}</p>

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                      <span className="flex items-center gap-1">
                        <User className="w-3 h-3 text-slate-400" />
                        {client?.name}
                      </span>
                      <span className="flex items-center gap-1">
                        <Mail className="w-3 h-3 text-slate-400" />
                        {client?.email}
                      </span>
                      <span className="font-semibold text-slate-700">
                        ${lead.expectedValue.toLocaleString()} {lead.currency}
                      </span>
                    </div>
                  </div>

                  <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-1 transition-all shrink-0" />
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
