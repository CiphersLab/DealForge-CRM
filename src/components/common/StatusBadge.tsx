'use client';

import React from 'react';
import { useCRM } from '../../context/CRMContext';
import { LeadPriority } from '../../types/crm';

export const StatusBadge: React.FC<{ statusId: string; className?: string }> = ({ statusId, className = '' }) => {
  const { leadStatuses } = useCRM();
  const status = leadStatuses.find((s) => s.id === statusId);

  if (!status) {
    return (
      <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 ${className}`}>
        <span className="w-1.5 h-1.5 rounded-full bg-slate-400 shrink-0" />
        <span>{statusId}</span>
      </span>
    );
  }

  // Dot color derived from the configured stage color classes (e.g. bg-blue-500/10 -> bg-blue-500).
  const colorMatch = (status.color || '').match(/bg-([a-z]+)-(\d+)/);
  const dotClass = colorMatch ? `bg-${colorMatch[1]}-500` : 'bg-slate-500';
  const badgeColor = status.color || 'bg-slate-100/80 text-slate-700 border-slate-200/60';

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium border ${badgeColor} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`} />
      <span className="whitespace-nowrap">{status.name}</span>
    </span>
  );
};

export const PriorityBadge: React.FC<{ priority: LeadPriority; className?: string }> = ({ priority, className = '' }) => {
  const configs: Record<LeadPriority, { dot: string; text: string; bg: string }> = {
    LOW: { dot: 'bg-slate-400', text: 'text-slate-600', bg: 'bg-slate-50' },
    MEDIUM: { dot: 'bg-sky-500', text: 'text-sky-700', bg: 'bg-sky-50/50' },
    HIGH: { dot: 'bg-amber-500', text: 'text-amber-700', bg: 'bg-amber-50/60' },
    URGENT: { dot: 'bg-rose-500', text: 'text-rose-700', bg: 'bg-rose-50/60' },
  };

  const cfg = configs[priority] || configs.MEDIUM;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium border border-transparent ${cfg.bg} ${cfg.text} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${cfg.dot}`} />
      <span className="capitalize">{priority.toLowerCase()}</span>
    </span>
  );
};
