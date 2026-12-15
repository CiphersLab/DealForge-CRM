'use client';

import React, { useState } from 'react';
import { useCRM } from '../../context/CRMContext';
import { Settings, RefreshCw, Database, Shield, CheckCircle2 } from 'lucide-react';

export const GeneralSettings: React.FC = () => {
  const { resetDemoData, leads, clients, users, proposals, messages, followUps } = useCRM();
  const [resetConfirm, setResetConfirm] = useState(false);

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl font-black text-slate-900 tracking-tight">CRM Platform & System Settings</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Global application environment preferences, database status, and demo reset controls
        </p>
      </div>

      {/* Database Persistence Status Card */}
      <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-2xs space-y-4">
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Database className="w-4 h-4 text-indigo-600" />
          <span>Local & Server Database State</span>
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

      {/* Reset Demo Data Card */}
      <div className="p-6 bg-rose-50/50 rounded-2xl border border-rose-200/80 shadow-2xs space-y-3">
        <div className="flex items-center gap-2">
          <RefreshCw className="w-5 h-5 text-rose-600" />
          <h3 className="text-sm font-bold text-rose-950">Reset Demo Database to Initial Factory State</h3>
        </div>
        <p className="text-xs text-rose-800 leading-relaxed max-w-xl">
          Restores all initial sales reps, demo leads (#1024 to #1032), conversation timelines, meeting transcripts, audio files, and packages back to pristine default values.
        </p>

        <div className="pt-2">
          {!resetConfirm ? (
            <button
              onClick={() => setResetConfirm(true)}
              className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              Reset Database to Factory Default
            </button>
          ) : (
            <div className="flex items-center gap-3">
              <button
                onClick={resetDemoData}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-700 hover:bg-rose-800 rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                Yes, Confirm Reset Now
              </button>
              <button
                onClick={() => setResetConfirm(false)}
                className="px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
