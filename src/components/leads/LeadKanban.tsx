'use client';

import React, { useState } from 'react';
import { useCRM } from '../../context/CRMContext';
import { PriorityBadge } from '../common/StatusBadge';
import { Avatar } from '../common/Avatar';
import {
  Plus,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';

export const LeadKanban: React.FC<{
  onSelectLead: (leadId: string) => void;
  onOpenAddLead: () => void;
}> = ({ onSelectLead, onOpenAddLead }) => {
  const { leads, clients, users, leadStatuses, countries, brands, developers, changeLeadStatus, currentUser, can } = useCRM();
  const viewAllLeads = can('leads:view_all');
  const canUpdate = can('leads:update');
  const canCreate = can('leads:create');

  // Visible Kanban Stages (order by stageOrder)
  const activeStages = leadStatuses
    .filter((s) => s.active && s.showInKanban)
    .sort((a, b) => a.stageOrder - b.stageOrder);

  const [brandFilter, setBrandFilter] = useState('ALL');
  const [developerFilter, setDeveloperFilter] = useState('ALL');

  // Leads visible for user and selected brand/developer filters
  const visibleLeads = leads.filter((l) => {
    if (l.archived) return false;
    if (!viewAllLeads && l.assignedToId !== currentUser.id) return false;
    const client = clients.find((c) => c.id === l.clientId);
    if (brandFilter !== 'ALL' && (l.brandId || client?.brandId) !== brandFilter) return false;
    if (developerFilter !== 'ALL' && client?.developerId !== developerFilter) return false;
    return true;
  });

  const [draggedLeadId, setDraggedLeadId] = useState<string | null>(null);

  const handleDragStart = (e: React.DragEvent, leadId: string) => {
    e.dataTransfer.setData('text/plain', leadId);
    setDraggedLeadId(leadId);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent, targetStatusId: string) => {
    e.preventDefault();
    if (!canUpdate) return;
    const leadId = e.dataTransfer.getData('text/plain') || draggedLeadId;
    if (leadId) {
      changeLeadStatus(leadId, targetStatusId, 'Moved via Kanban drag-and-drop');
      setDraggedLeadId(null);
    }
  };

  const moveStage = (leadId: string, currentStatusId: string, direction: 'prev' | 'next') => {
    if (!canUpdate) return;
    const currentIndex = activeStages.findIndex((s) => s.id === currentStatusId);
    if (currentIndex === -1) return;

    const nextIndex = direction === 'next' ? currentIndex + 1 : currentIndex - 1;
    if (nextIndex >= 0 && nextIndex < activeStages.length) {
      changeLeadStatus(leadId, activeStages[nextIndex].id, `Moved via Kanban stage stepper`);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Sales Pipeline</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Drag cards or use stage steppers to advance opportunities through deal stages
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            className="text-xs rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-700 bg-white"
          >
            <option value="ALL">All Brands</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
          <select
            value={developerFilter}
            onChange={(e) => setDeveloperFilter(e.target.value)}
            className="text-xs rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-700 bg-white"
          >
            <option value="ALL">All Developers</option>
            {developers.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        {canCreate && (
          <button
            onClick={onOpenAddLead}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg shadow-xs transition-colors cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Lead</span>
          </button>
        )}
        </div>
      </div>

      {/* Kanban Board Horizontal Scroll Container */}
      <div className="flex gap-4 overflow-x-auto pb-6 pt-1 items-start min-h-[calc(100vh-220px)]">
        {activeStages.map((stage, sIdx) => {
          const stageLeads = visibleLeads.filter((l) => l.statusId === stage.id);
          const stageTotal = stageLeads.reduce((acc, l) => acc + (l.expectedValue || 0), 0);

          return (
            <div
              key={stage.id}
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, stage.id)}
              className="w-72 shrink-0 bg-slate-100/70 rounded-xl p-3 border border-slate-200/80 flex flex-col max-h-[calc(100vh-230px)]"
            >
              {/* Column Header */}
              <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-200/70">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-indigo-600" />
                  <h3 className="text-xs font-bold text-slate-800 tracking-tight">{stage.name}</h3>
                  <span className="text-[11px] font-mono tabular-nums text-slate-400">
                    {stageLeads.length}
                  </span>
                </div>
                <span className="text-[11px] font-mono tabular-nums font-semibold text-slate-700">
                  ${stageTotal.toLocaleString()}
                </span>
              </div>

              {/* Cards Column */}
              <div className="space-y-2.5 overflow-y-auto pr-1 flex-1">
                {stageLeads.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
                    No deals in this stage
                  </div>
                ) : (
                  stageLeads.map((lead) => {
                    const client = clients.find((c) => c.id === lead.clientId);
                    const country = countries.find((co) => co.id === client?.countryId);
                    const salesperson = users.find((u) => u.id === lead.assignedToId);

                    return (
                      <div
                        key={lead.id}
                        draggable={canUpdate}
                        onDragStart={(e) => canUpdate && handleDragStart(e, lead.id)}
                        onClick={() => onSelectLead(lead.id)}
                        className="p-3 bg-white rounded-lg border border-slate-200/90 shadow-2xs hover:shadow-xs hover:border-slate-300 transition-all cursor-pointer group select-none relative"
                      >
                        {/* Card Header: Lead ID & Priority */}
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-[11px] font-mono text-slate-500 font-medium">
                            {lead.leadNumber}
                          </span>
                          <PriorityBadge priority={lead.priority} />
                        </div>

                        {/* Company & Client */}
                        <h4 className="text-xs font-semibold text-slate-900 truncate leading-snug">
                          {client?.companyName}
                        </h4>
                        <p className="text-[11px] text-slate-400 truncate mb-2">
                          {client?.name}
                        </p>

                        {/* Value & Country Flag */}
                        <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs font-medium">
                          <span className="font-mono tabular-nums font-bold text-slate-900">
                            ${lead.expectedValue.toLocaleString()}
                          </span>
                          <span className="flex items-center gap-1 text-[11px] text-slate-500">
                            <span>{country?.flag || '🌐'}</span>
                            <span className="truncate max-w-[60px]">{country?.code || 'Global'}</span>
                          </span>
                        </div>

                        {/* Footer: Salesperson & Stage Stepper */}
                        <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <Avatar name={salesperson?.name || 'Sales'} avatarUrl={salesperson?.avatar} size="sm" />
                            <span className="text-[11px] text-slate-500 truncate max-w-[80px]">
                              {salesperson?.name?.split(' ')[0]}
                            </span>
                          </div>

                          {/* Quick stage stepper controls */}
                          <div
                            className={`flex items-center gap-1 opacity-70 group-hover:opacity-100 ${canUpdate ? '' : 'hidden'}`}
                            onClick={(e) => e.stopPropagation()}
                          >
                            {sIdx > 0 && (
                              <button
                                onClick={() => moveStage(lead.id, stage.id, 'prev')}
                                className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-slate-700 cursor-pointer transition-colors"
                                title="Move to previous stage"
                              >
                                <ChevronLeft className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {sIdx < activeStages.length - 1 && (
                              <button
                                onClick={() => moveStage(lead.id, stage.id, 'next')}
                                className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-indigo-600 cursor-pointer transition-colors"
                                title="Move to next stage"
                              >
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
