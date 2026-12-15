'use client';

import React, { useState, useMemo } from 'react';
import { useCRM } from '../../context/CRMContext';
import { StatusBadge, PriorityBadge } from '../common/StatusBadge';
import { Avatar } from '../common/Avatar';
import {
  Search,
  Plus,
  Filter,
  X,
  UserCheck,
  Archive,
  ArrowRight,
  CheckSquare,
  Square,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import { AddLeadModal } from './AddLeadModal';
import { AssignLeadModal } from './AssignLeadModal';

export const LeadList: React.FC<{
  onSelectLead: (leadId: string) => void;
}> = ({ onSelectLead }) => {
  const {
    leads,
    clients,
    users,
    services,
    countries,
    leadStatuses,
    brands,
    developers,
    channelSources,
    currentUser,
    archiveLead,
    bulkAssignLeads,
    bulkUpdateLeadStatus,
    can,
  } = useCRM();

  const viewAllLeads = can('leads:view_all');
  const canAssign = can('leads:assign');
  const canArchive = can('leads:archive');
  const canCreate = can('leads:create');
  const canUpdate = can('leads:update');

  // Filters State
  const [search, setSearch] = useState('');
  const [stageCategory, setStageCategory] = useState<'ALL' | 'ACTIVE' | 'WON' | 'LOST'>('ALL');
  const [salespersonFilter, setSalespersonFilter] = useState(viewAllLeads ? 'ALL' : currentUser.id);
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [countryFilter, setCountryFilter] = useState('ALL');
  const [brandFilter, setBrandFilter] = useState('ALL');
  const [developerFilter, setDeveloperFilter] = useState('ALL');
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Bulk Selection State
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [bulkStatusId, setBulkStatusId] = useState('');
  const [bulkSalesUserId, setBulkSalesUserId] = useState('');

  // Modals
  const [addLeadOpen, setAddLeadOpen] = useState(false);
  const [assignModalLeadId, setAssignModalLeadId] = useState<string | null>(null);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 12;

  // Filtered Leads
  const filteredLeads = useMemo(() => {
    return leads.filter((lead) => {
      if (lead.archived) return false;

      if (!viewAllLeads && lead.assignedToId !== currentUser.id) {
        return false;
      }

      if (salespersonFilter !== 'ALL' && lead.assignedToId !== salespersonFilter) {
        return false;
      }

      if (priorityFilter !== 'ALL' && lead.priority !== priorityFilter) {
        return false;
      }

      const client = clients.find((c) => c.id === lead.clientId);
      const leadBrandId = lead.brandId || client?.brandId;
      if (brandFilter !== 'ALL' && leadBrandId !== brandFilter) return false;
      if (developerFilter !== 'ALL' && client?.developerId !== developerFilter) return false;
      if (sourceFilter !== 'ALL' && lead.sourceId !== sourceFilter) return false;

      // Dynamic stage categorization based on configured flags
      const status = leadStatuses.find((st) => st.id === lead.statusId);
      if (stageCategory === 'ACTIVE') {
        if (status?.isClosed) return false;
      } else if (stageCategory === 'WON') {
        if (!status?.isWon) return false;
      } else if (stageCategory === 'LOST') {
        if (!status?.isLost) return false;
      }

      if (countryFilter !== 'ALL' && client?.countryId !== countryFilter) {
        return false;
      }

      if (search.trim()) {
        const q = search.toLowerCase();
        const clientName = client?.name.toLowerCase() || '';
        const companyName = client?.companyName.toLowerCase() || '';
        const leadNum = lead.leadNumber.toLowerCase();
        const title = lead.title.toLowerCase();

        return (
          leadNum.includes(q) ||
          title.includes(q) ||
          clientName.includes(q) ||
          companyName.includes(q)
        );
      }

      return true;
    });
  }, [
    leads,
    clients,
    search,
    stageCategory,
    salespersonFilter,
    priorityFilter,
    countryFilter,
    brandFilter,
    developerFilter,
    sourceFilter,
    leadStatuses,
    brands,
    viewAllLeads,
    currentUser.id,
  ]);

  // Paginated
  const totalPages = Math.max(1, Math.ceil(filteredLeads.length / pageSize));
  const paginatedLeads = filteredLeads.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const toggleSelectAll = () => {
    if (selectedLeadIds.length === paginatedLeads.length) {
      setSelectedLeadIds([]);
    } else {
      setSelectedLeadIds(paginatedLeads.map((l) => l.id));
    }
  };

  const toggleSelectLead = (id: string) => {
    setSelectedLeadIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkAssign = () => {
    if (!bulkSalesUserId || selectedLeadIds.length === 0) return;
    bulkAssignLeads(selectedLeadIds, bulkSalesUserId, 'Bulk reassigned from Leads directory');
    setSelectedLeadIds([]);
  };

  const handleBulkStatusChange = () => {
    if (!bulkStatusId || selectedLeadIds.length === 0) return;
    bulkUpdateLeadStatus(selectedLeadIds, bulkStatusId);
    setSelectedLeadIds([]);
  };

  const clearFilters = () => {
    setSearch('');
    setStageCategory('ALL');
    setPriorityFilter('ALL');
    setCountryFilter('ALL');
    setBrandFilter('ALL');
    setDeveloperFilter('ALL');
    setSourceFilter('ALL');
    setSalespersonFilter(viewAllLeads ? 'ALL' : currentUser.id);
  };

  const hasActiveFilters =
    search.trim() !== '' ||
    stageCategory !== 'ALL' ||
    priorityFilter !== 'ALL' ||
    countryFilter !== 'ALL' ||
    brandFilter !== 'ALL' ||
    developerFilter !== 'ALL' ||
    sourceFilter !== 'ALL' ||
    salespersonFilter !== (viewAllLeads ? 'ALL' : currentUser.id);

  return (
    <div className="space-y-4">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            {viewAllLeads ? 'Leads Directory' : 'My Assigned Leads'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {filteredLeads.length} opportunities · Track deals from discovery to close
          </p>
        </div>

        {canCreate && (
          <button
            onClick={() => setAddLeadOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer shadow-xs self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Lead</span>
          </button>
        )}
      </div>

      {/* Streamlined Toolbar: Search + Quick Category Tabs + Filter Toggle */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs p-3 space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Quick Segmented Category Tabs */}
          <div className="flex items-center p-0.5 bg-slate-100 rounded-lg text-xs font-medium self-start overflow-x-auto max-w-full">
            {[
              { id: 'ALL', label: 'All Deals' },
              { id: 'ACTIVE', label: 'Active Pipeline' },
              { id: 'WON', label: 'Won / Confirmed' },
              { id: 'LOST', label: 'Archived / Lost' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => {
                  setStageCategory(tab.id as any);
                  setCurrentPage(1);
                }}
                className={`px-3 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  stageCategory === tab.id
                    ? 'bg-white text-slate-900 shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search Box & Filter Button */}
          <div className="flex items-center gap-2 flex-1 md:max-w-md md:justify-end">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search deals, company, client..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full text-xs rounded-lg border border-slate-200 pl-8 pr-7 py-1.5 text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:border-slate-400 bg-slate-50/50"
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors flex items-center gap-1.5 cursor-pointer shrink-0 ${
                showAdvancedFilters || hasActiveFilters
                  ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              <span>Filters</span>
            </button>

            {hasActiveFilters && (
              <button
                onClick={clearFilters}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                title="Reset all filters"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Optional Collapsible Filter Tray */}
        {showAdvancedFilters && (
          <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3 animate-in fade-in duration-100">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Brand</label>
              <select
                value={brandFilter}
                onChange={(e) => { setBrandFilter(e.target.value); setCurrentPage(1); }}
                className="w-full text-xs rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-700 bg-white"
              >
                <option value="ALL">All Brands</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Developer</label>
              <select
                value={developerFilter}
                onChange={(e) => { setDeveloperFilter(e.target.value); setCurrentPage(1); }}
                className="w-full text-xs rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-700 bg-white"
              >
                <option value="ALL">All Developers</option>
                {developers.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Source / Channel</label>
              <select
                value={sourceFilter}
                onChange={(e) => { setSourceFilter(e.target.value); setCurrentPage(1); }}
                className="w-full text-xs rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-700 bg-white"
              >
                <option value="ALL">All Sources / Channels</option>
                {channelSources.map((src) => (
                  <option key={src.id} value={src.id}>{src.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Priority</label>
              <select
                value={priorityFilter}
                onChange={(e) => {
                  setPriorityFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full text-xs rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-700 bg-white"
              >
                <option value="ALL">All Priorities</option>
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Country</label>
              <select
                value={countryFilter}
                onChange={(e) => {
                  setCountryFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full text-xs rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-700 bg-white"
              >
                <option value="ALL">All Countries</option>
                {countries.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.flag} {c.name}
                  </option>
                ))}
              </select>
            </div>

            {viewAllLeads && (
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Sales Representative</label>
                <select
                  value={salespersonFilter}
                  onChange={(e) => {
                    setSalespersonFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full text-xs rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-700 bg-white"
                >
                  <option value="ALL">All Team Members</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Floating Batch Actions Bar */}
      {selectedLeadIds.length > 0 && (canUpdate || canAssign) && (
        <div className="p-3 bg-slate-900 text-white rounded-xl shadow-lg flex flex-wrap items-center justify-between gap-3 text-xs animate-in fade-in">
          <div className="flex items-center gap-2 font-medium">
            <CheckSquare className="w-4 h-4 text-indigo-400" />
            <span>{selectedLeadIds.length} lead(s) selected</span>
          </div>

          <div className="flex items-center gap-2">
            {canUpdate && (
              <>
                <select
                  value={bulkStatusId}
                  onChange={(e) => setBulkStatusId(e.target.value)}
                  className="text-xs rounded-lg bg-slate-800 border border-slate-700 px-2 py-1 text-white"
                >
                  <option value="">Move Stage...</option>
                  {leadStatuses.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <button
                  onClick={handleBulkStatusChange}
                  disabled={!bulkStatusId}
                  className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 font-semibold rounded-lg cursor-pointer"
                >
                  Apply
                </button>
              </>
            )}

            {canAssign && (
              <>
                <select
                  value={bulkSalesUserId}
                  onChange={(e) => setBulkSalesUserId(e.target.value)}
                  className="text-xs rounded-lg bg-slate-800 border border-slate-700 px-2 py-1 text-white"
                >
                  <option value="">Reassign To...</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
                <button
                  onClick={handleBulkAssign}
                  disabled={!bulkSalesUserId}
                  className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 font-semibold rounded-lg cursor-pointer"
                >
                  Assign
                </button>
              </>
            )}

            <button
              onClick={() => setSelectedLeadIds([])}
              className="text-slate-400 hover:text-white px-2 py-1 cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Main Leads Table */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/70 text-slate-500 font-medium border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3 w-8">
                  <button onClick={toggleSelectAll} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                    {selectedLeadIds.length === paginatedLeads.length && paginatedLeads.length > 0 ? (
                      <CheckSquare className="w-3.5 h-3.5 text-indigo-600" />
                    ) : (
                      <Square className="w-3.5 h-3.5" />
                    )}
                  </button>
                </th>
                <th className="py-2.5 px-3">Ref</th>
                <th className="py-2.5 px-4">Client & Company</th>
                <th className="py-2.5 px-3">Country</th>
                <th className="py-2.5 px-3">Service</th>
                <th className="py-2.5 px-3">Owner</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Priority</th>
                <th className="py-2.5 px-4 text-right">Value</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedLeads.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    No leads found matching current criteria.
                  </td>
                </tr>
              ) : (
                paginatedLeads.map((lead) => {
                  const client = clients.find((c) => c.id === lead.clientId);
                  const country = countries.find((co) => co.id === client?.countryId);
                  const service = services.find((srv) => srv.id === lead.serviceId);
                  const salesperson = users.find((u) => u.id === lead.assignedToId);
                  const isSelected = selectedLeadIds.includes(lead.id);

                  return (
                    <tr
                      key={lead.id}
                      onClick={() => onSelectLead(lead.id)}
                      className={`hover:bg-slate-50/60 transition-colors cursor-pointer ${
                        isSelected ? 'bg-indigo-50/40' : ''
                      }`}
                    >
                      <td
                        className="py-3 px-3"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleSelectLead(lead.id);
                        }}
                      >
                        <button className="text-slate-400 hover:text-slate-700 cursor-pointer">
                          {isSelected ? (
                            <CheckSquare className="w-3.5 h-3.5 text-indigo-600" />
                          ) : (
                            <Square className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </td>

                      <td className="py-3 px-3 font-mono text-slate-500 whitespace-nowrap text-[11px]">
                        {lead.leadNumber}
                      </td>

                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900 truncate max-w-[170px]">
                          {client?.companyName || 'Company'}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate max-w-[170px]">
                          {client?.name}
                        </p>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap text-slate-600">
                        <span className="flex items-center gap-1.5">
                          <span>{country?.flag || '🌐'}</span>
                          <span className="text-[11px]">{country?.code}</span>
                        </span>
                      </td>

                      <td className="py-3 px-3 text-slate-600 truncate max-w-[130px]">
                        {service?.name || 'Custom'}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <Avatar name={salesperson?.name || 'Sales'} avatarUrl={salesperson?.avatar} size="sm" />
                          <span className="text-slate-700 truncate max-w-[90px] text-[11px]">
                            {salesperson?.name?.split(' ')[0]}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <StatusBadge statusId={lead.statusId} />
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <PriorityBadge priority={lead.priority} />
                      </td>

                      <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                        ${lead.expectedValue.toLocaleString()}
                      </td>

                      <td
                        className="py-3 px-3 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1">
                          {canAssign && (
                            <button
                              onClick={() => setAssignModalLeadId(lead.id)}
                              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md cursor-pointer transition-colors"
                              title="Reassign deal"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canArchive && (
                            <button
                              onClick={() => archiveLead(lead.id)}
                              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md cursor-pointer transition-colors"
                              title="Archive deal"
                            >
                              <Archive className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            onClick={() => onSelectLead(lead.id)}
                            className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 rounded-md cursor-pointer transition-colors"
                            title="Open Deal Workspace"
                          >
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>
            Showing {(currentPage - 1) * pageSize + 1} to{' '}
            {Math.min(currentPage * pageSize, filteredLeads.length)} of {filteredLeads.length} leads
          </span>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
              disabled={currentPage === 1}
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono tabular-nums px-2">
              {currentPage} / {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
              disabled={currentPage === totalPages}
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Add Lead Quick Modal */}
      <AddLeadModal
        isOpen={addLeadOpen}
        onClose={() => setAddLeadOpen(false)}
        onLeadCreated={onSelectLead}
      />

      {/* Reassign Modal */}
      {assignModalLeadId && (
        <AssignLeadModal
          isOpen={!!assignModalLeadId}
          onClose={() => setAssignModalLeadId(null)}
          leadId={assignModalLeadId}
        />
      )}
    </div>
  );
};
