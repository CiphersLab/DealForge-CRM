'use client';

import React, { useMemo, useState } from 'react';
import { useCRM } from '../../context/CRMContext';
import { Download, Share2, Globe, Briefcase, Building2, Code2, Users } from 'lucide-react';

export const ReportsPage: React.FC = () => {
  const { leads, clients, services, channelSources, countries, brands, developers, leadStatuses } = useCRM();

  const [dateRange, setDateRange] = useState<'30D' | '90D' | 'YTD' | 'ALL'>('30D');
  const [brandFilter, setBrandFilter] = useState('ALL');
  const [developerFilter, setDeveloperFilter] = useState('ALL');
  const [sourceFilter, setSourceFilter] = useState('ALL');

  const statusById = useMemo(
    () => Object.fromEntries(leadStatuses.map((s) => [s.id, s])),
    [leadStatuses]
  );

  const reportLeads = useMemo(() => {
    return leads.filter((lead) => {
      const client = clients.find((c) => c.id === lead.clientId);
      if (brandFilter !== 'ALL' && (lead.brandId || client?.brandId) !== brandFilter) return false;
      if (developerFilter !== 'ALL' && client?.developerId !== developerFilter) return false;
      if (sourceFilter !== 'ALL' && lead.sourceId !== sourceFilter) return false;
      return true;
    });
  }, [leads, clients, brandFilter, developerFilter, sourceFilter]);

  const totalDeals = reportLeads.length;
  const wonLeads = reportLeads.filter((l) => statusById[l.statusId]?.isWon);
  const lostLeads = reportLeads.filter((l) => statusById[l.statusId]?.isLost);
  const openLeads = reportLeads.filter((l) => !statusById[l.statusId]?.isClosed);
  const totalRevenue = wonLeads.reduce((sum, l) => sum + (l.expectedValue || 0), 0);
  const wonDeals = wonLeads.length;
  const conversionRate = totalDeals > 0 ? Math.round((wonDeals / totalDeals) * 100) : 0;

  const leadBrand = (lead: typeof leads[number]) => {
    const client = clients.find((c) => c.id === lead.clientId);
    return lead.brandId || client?.brandId || '';
  };
  const leadDeveloper = (lead: typeof leads[number]) => {
    const client = clients.find((c) => c.id === lead.clientId);
    return client?.developerId || '';
  };

  const brandStats = brands.map((brand) => {
    const brandLeads = reportLeads.filter((l) => leadBrand(l) === brand.id);
    const brandWon = brandLeads.filter((l) => statusById[l.statusId]?.isWon);
    return {
      brand,
      count: brandLeads.length,
      won: brandWon.length,
      value: brandWon.reduce((sum, l) => sum + (l.expectedValue || 0), 0),
    };
  });

  const developerStats = developers.map((dev) => {
    const devLeads = reportLeads.filter((l) => leadDeveloper(l) === dev.id);
    const devWon = devLeads.filter((l) => statusById[l.statusId]?.isWon);
    const devClients = new Set(devLeads.map((l) => l.clientId)).size;
    return {
      developer: dev,
      count: devLeads.length,
      clients: devClients,
      won: devWon.length,
      value: devWon.reduce((sum, l) => sum + (l.expectedValue || 0), 0),
    };
  });

  const exportToCSV = () => {
    const headers = [
      'Lead Number',
      'Client Name',
      'Company',
      'Country',
      'Service',
      'Source / Channel',
      'Brand',
      'Developer',
      'Pipeline Stage',
      'Priority',
      'Expected Value',
      'Currency',
      'Created Date',
    ];

    const rows = reportLeads.map((lead) => {
      const client = clients.find((c) => c.id === lead.clientId);
      const country = countries.find((co) => co.id === client?.countryId);
      const service = services.find((s) => s.id === lead.serviceId);
      const source = channelSources.find((src) => src.id === lead.sourceId);
      const brand = brands.find((b) => b.id === leadBrand(lead));
      const developer = developers.find((d) => d.id === leadDeveloper(lead));
      const status = statusById[lead.statusId];

      return [
        lead.leadNumber,
        `"${(client?.name || '').replace(/"/g, '""')}"`,
        `"${(client?.companyName || '').replace(/"/g, '""')}"`,
        `"${country?.name || ''}"`,
        `"${service?.name || ''}"`,
        `"${source?.name || ''}"`,
        `"${brand?.name || ''}"`,
        `"${developer?.name || ''}"`,
        `"${status?.name || ''}"`,
        lead.priority,
        lead.expectedValue,
        lead.currency,
        lead.createdAt.split('T')[0],
      ].join(',');
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `DealForge_Sales_Report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Sales Analytics &amp; Intelligence</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Brand, developer, channel attribution, regional funnels and executive revenue metrics
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Date Filter */}
          <div className="flex items-center p-0.5 bg-slate-100 rounded-lg text-xs font-medium">
            {(['30D', '90D', 'YTD', 'ALL'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setDateRange(r)}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                  dateRange === r ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          <button
            onClick={exportToCSV}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg shadow-xs transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-3 flex flex-wrap items-center gap-2">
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
        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          className="text-xs rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-700 bg-white"
        >
          <option value="ALL">All Sources / Channels</option>
          {channelSources.map((src) => (
            <option key={src.id} value={src.id}>{src.name}</option>
          ))}
        </select>
        <span className="text-[11px] text-slate-400 ml-auto">{totalDeals} lead(s) in view</span>
      </div>

      {/* Top Highlight Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white rounded-xl border border-slate-200/90 shadow-xs">
          <span className="text-xs font-medium text-slate-500">Won Revenue</span>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            ${totalRevenue.toLocaleString()}
          </p>
          <p className="text-xs text-emerald-600 font-medium mt-1">{wonDeals} won deal(s)</p>
        </div>

        <div className="p-4 bg-white rounded-xl border border-slate-200/90 shadow-xs">
          <span className="text-xs font-medium text-slate-500">Overall Win Rate</span>
          <p className="text-2xl font-bold text-indigo-600 font-mono tabular-nums mt-1">{conversionRate}%</p>
          <p className="text-xs text-slate-500 mt-1">Across all inbound sources</p>
        </div>

        <div className="p-4 bg-white rounded-xl border border-slate-200/90 shadow-xs">
          <span className="text-xs font-medium text-slate-500">Open Opportunities</span>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">{openLeads.length}</p>
          <p className="text-xs text-slate-500 mt-1">In active pipeline stages</p>
        </div>

        <div className="p-4 bg-white rounded-xl border border-slate-200/90 shadow-xs">
          <span className="text-xs font-medium text-slate-500">Lost Deals</span>
          <p className="text-2xl font-bold text-rose-600 font-mono tabular-nums mt-1">{lostLeads.length}</p>
          <p className="text-xs text-slate-500 mt-1">{totalDeals - wonDeals - openLeads.length - lostLeads.length >= 0 ? 'Closed / rejected' : 'Closed / rejected'}</p>
        </div>
      </div>

      {/* Breakdown Grids */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Brand Breakdown */}
        <div className="p-5 bg-white rounded-xl border border-slate-200/90 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-indigo-600" />
              <span>Brand / Business Performance</span>
            </h3>
            <span className="text-xs text-slate-400">Leads &amp; won value</span>
          </div>
          <div className="space-y-3">
            {brandStats.map(({ brand, count, won, value }) => {
              const pct = totalDeals > 0 ? Math.round((count / totalDeals) * 100) : 0;
              return (
                <div key={brand.id} className="space-y-1">
                  <div className="flex justify-between text-xs gap-2">
                    <span className="font-medium text-slate-800 flex items-center gap-1.5">
                      <span className={`w-2 h-2 rounded-full ${brand.color || 'bg-indigo-500'}`} />
                      {brand.name}
                    </span>
                    <span className="text-slate-600 font-mono tabular-nums text-right">
                      {count} leads · {won} won · <strong className="text-slate-900">${value.toLocaleString()}</strong> ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Developer Breakdown */}
        <div className="p-5 bg-white rounded-xl border border-slate-200/90 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Code2 className="w-4 h-4 text-emerald-600" />
              <span>Developer Workload &amp; Revenue</span>
            </h3>
            <span className="text-xs text-slate-400">Clients / leads / won</span>
          </div>
          <div className="space-y-3">
            {developerStats.map(({ developer, count, clients: devClients, won, value }) => {
              const pct = totalDeals > 0 ? Math.round((count / totalDeals) * 100) : 0;
              return (
                <div key={developer.id} className="space-y-1">
                  <div className="flex justify-between text-xs gap-2">
                    <span className="font-medium text-slate-800 flex items-center gap-1.5">
                      <span className={`w-2 h-2 rounded-full ${developer.color || 'bg-emerald-500'}`} />
                      {developer.name}
                    </span>
                    <span className="text-slate-600 font-mono tabular-nums text-right">
                      {devClients} clients · {count} leads · {won} won · <strong className="text-slate-900">${value.toLocaleString()}</strong>
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
            <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-400">
              Unassigned leads: {reportLeads.filter((l) => !leadDeveloper(l)).length}
            </div>
          </div>
        </div>

        {/* Source Attribution Breakdown */}
        <div className="p-5 bg-white rounded-xl border border-slate-200/90 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Share2 className="w-4 h-4 text-indigo-600" />
              <span>Source / Channel Attribution</span>
            </h3>
            <span className="text-xs text-slate-400">Volume &amp; Value</span>
          </div>

          <div className="space-y-3">
            {channelSources.map((src) => {
              const count = reportLeads.filter((l) => l.sourceId === src.id).length;
              const val = reportLeads
                .filter((l) => l.sourceId === src.id)
                .reduce((acc, l) => acc + (l.expectedValue || 0), 0);
              const pct = totalDeals > 0 ? Math.round((count / totalDeals) * 100) : 0;

              return (
                <div key={src.id} className="space-y-1">
                  <div className="flex justify-between text-xs gap-2">
                    <span className="font-medium text-slate-800">{src.name}</span>
                    <span className="text-slate-600 font-mono tabular-nums text-right">
                      {count} deals · <strong className="text-slate-900">${val.toLocaleString()}</strong> ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Regional Performance Breakdown */}
        <div className="p-5 bg-white rounded-xl border border-slate-200/90 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Globe className="w-4 h-4 text-emerald-600" />
              <span>Regional Market Distribution</span>
            </h3>
            <span className="text-xs text-slate-400">Target countries</span>
          </div>

          <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
            {countries.map((country) => {
              const count = reportLeads.filter((l) => {
                const c = clients.find((cl) => cl.id === l.clientId);
                return c?.countryId === country.id;
              }).length;
              const pct = totalDeals > 0 ? Math.round((count / totalDeals) * 100) : 0;

              return (
                <div key={country.id} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="flex items-center gap-1.5 font-medium text-slate-800">
                      <span>{country.flag}</span>
                      <span>{country.name}</span>
                    </span>
                    <span className="text-slate-600 font-mono tabular-nums">
                      {count} leads ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Service Type Distribution */}
        <div className="p-5 bg-white rounded-xl border border-slate-200/90 shadow-xs space-y-4 lg:col-span-2">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-indigo-600" />
              <span>Service Offering Breakdown</span>
            </h3>
            <span className="text-xs text-slate-400">Opportunity volume by service</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {services.map((srv) => {
              const count = reportLeads.filter((l) => l.serviceId === srv.id).length;
              const totalVal = reportLeads
                .filter((l) => l.serviceId === srv.id)
                .reduce((acc, l) => acc + (l.expectedValue || 0), 0);

              return (
                <div key={srv.id} className="p-3.5 rounded-lg bg-slate-50 border border-slate-100 space-y-1">
                  <span className="text-xs font-semibold text-slate-900 block truncate">{srv.name}</span>
                  <p className="text-lg font-bold text-slate-900 font-mono tabular-nums">
                    ${totalVal.toLocaleString()}
                  </p>
                  <p className="text-[11px] text-slate-500">{count} active opportunities</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
