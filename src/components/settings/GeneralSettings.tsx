'use client';

import React from 'react';
import { useCRM } from '../../context/CRMContext';
import { Database } from 'lucide-react';

export const GeneralSettings: React.FC = () => {
  const { leads, clients, proposals, messages } = useCRM();

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl font-black text-slate-900 tracking-tight">CRM Platform &amp; System Settings</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Global application environment preferences and database status
        </p>
      </div>

      {/* Database Persistence Status Card */}
      <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-2xs space-y-4">
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Database className="w-4 h-4 text-indigo-600" />
          <span>Local &amp; Server Database State</span>
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Leads</span>
            <p className="text-base font-black text-slate-900 mt-1">{leads.length} Records</p>
          </div>
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Clients</span>
            <p className="text-base font-black text-slate-900 mt-1">{clients.length} Accounts</p>
          </div>
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Messages</span>
            <p className="text-base font-black text-slate-900 mt-1">{messages.length} Logged</p>
          </div>
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Proposals</span>
            <p className="text-base font-black text-slate-900 mt-1">{proposals.length} Commercial</p>
          </div>
        </div>
      </div>
    </div>
  );
};
