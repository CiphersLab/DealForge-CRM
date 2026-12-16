'use client';

import React, { useState } from 'react';
import { useCRM } from '@/context/CRMContext';
import { withBasePath } from '@/lib/base-path';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Download,
  FileSpreadsheet,
  FileText,
  Users,
  Receipt,
  CheckCircle2,
  AlertCircle,
  Upload,
} from 'lucide-react';

type Entity = 'leads' | 'clients' | 'invoices';

interface ImportResult {
  total: number;
  created: number;
  updated: number;
  failed: number;
  errors: { row: number; error: string }[];
}

async function downloadFile(url: string, fallbackName: string) {
  const res = await fetch(withBasePath(url));
  if (!res.ok) {
    let message = 'Download failed.';
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      // ignore
    }
    throw new Error(message);
  }
  const blob = await res.blob();
  const disposition = res.headers.get('content-disposition') || '';
  const match = disposition.match(/filename="([^"]+)"/);
  const filename = match?.[1] || fallbackName;
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(objectUrl);
}

export const DataTransferPage: React.FC = () => {
  const { leads, clients, invoices, can } = useCRM();
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [files, setFiles] = useState<Record<'leads' | 'clients', File | null>>({ leads: null, clients: null });
  const [results, setResults] = useState<Partial<Record<'leads' | 'clients', ImportResult>>>({});

  const exportData = async (entity: Entity, format: 'csv' | 'xlsx') => {
    setBusy(`export-${entity}-${format}`);
    setMessage(null);
    try {
      await downloadFile(`/api/export/${entity}?format=${format}`, `dealforge-${entity}.${format}`);
      setMessage({ type: 'success', text: `${entity[0].toUpperCase() + entity.slice(1)} exported as ${format.toUpperCase()}.` });
    } catch (error) {
      setMessage({ type: 'error', text: error instanceof Error ? error.message : 'Export failed.' });
    } finally {
      setBusy(null);
    }
  };

  const templateData = async (entity: 'leads' | 'clients', format: 'csv' | 'xlsx') => {
    setBusy(`template-${entity}-${format}`);
    setMessage(null);
    try {
      await downloadFile(
        `/api/import/template/${entity}?format=${format}`,
        `dealforge-${entity}-import-sample.${format}`
      );
    } catch (error) {
      setMessage({ type: 'error', text: error instanceof Error ? error.message : 'Template download failed.' });
    } finally {
      setBusy(null);
    }
  };

  const importData = async (entity: 'leads' | 'clients') => {
    const file = files[entity];
    if (!file) {
      setMessage({ type: 'error', text: 'Choose a CSV or Excel file first.' });
      return;
    }
    setBusy(`import-${entity}`);
    setMessage(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch(withBasePath(`/api/import/${entity}`), { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Import failed.');
      setResults((prev) => ({ ...prev, [entity]: data as ImportResult }));
      setMessage({
        type: data.failed > 0 ? 'error' : 'success',
        text: `${entity[0].toUpperCase() + entity.slice(1)} import finished: ${data.created} created, ${data.updated} updated, ${data.failed} failed.`,
      });
      setFiles((prev) => ({ ...prev, [entity]: null }));
    } catch (error) {
      setMessage({ type: 'error', text: error instanceof Error ? error.message : 'Import failed.' });
    } finally {
      setBusy(null);
    }
  };

  const DataCard: React.FC<{
    entity: 'leads' | 'clients';
    title: string;
    description: string;
    count: number;
  }> = ({ entity, title, description, count }) => (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 space-y-4">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
          {entity === 'leads' ? <Users className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
        </div>
        <div>
          <h3 className="text-sm font-bold text-slate-900">{title}</h3>
          <p className="text-xs text-slate-500 mt-0.5">{description}</p>
          <p className="text-[11px] text-slate-400 mt-1">{count} accessible record(s)</p>
        </div>
      </div>

      <div>
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">Export</p>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => exportData(entity, 'xlsx')}
            disabled={busy !== null}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
          </button>
          <button
            onClick={() => exportData(entity, 'csv')}
            disabled={busy !== null}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
        </div>
      </div>

      <div className="pt-3 border-t border-slate-100">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">Sample import file</p>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => templateData(entity, 'xlsx')}
            disabled={busy !== null}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 disabled:opacity-60 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> Sample Excel
          </button>
          <button
            onClick={() => templateData(entity, 'csv')}
            disabled={busy !== null}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" /> Sample CSV
          </button>
        </div>
      </div>

      {can('leads:create') && (
        <div className="pt-3 border-t border-slate-100 space-y-2.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Import</p>
          <input
            id={`import-${entity}`}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={(e) => setFiles((prev) => ({ ...prev, [entity]: e.target.files?.[0] || null }))}
            className="block w-full text-[11px] text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200 cursor-pointer"
          />
          <button
            onClick={() => importData(entity)}
            disabled={busy !== null || !files[entity]}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            {busy === `import-${entity}` ? 'Importing…' : `Import ${title}`}
          </button>
          {results[entity] && (
            <div className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1">
              <div className="flex flex-wrap gap-3">
                <span>Total: <strong>{results[entity]!.total}</strong></span>
                <span className="text-emerald-700">Created: <strong>{results[entity]!.created}</strong></span>
                <span className="text-indigo-700">Updated: <strong>{results[entity]!.updated}</strong></span>
                <span className="text-rose-700">Failed: <strong>{results[entity]!.failed}</strong></span>
              </div>
              {results[entity]!.errors.length > 0 && (
                <div className="max-h-32 overflow-y-auto pt-1.5 space-y-0.5">
                  {results[entity]!.errors.slice(0, 25).map((err) => (
                    <div key={`${err.row}-${err.error}`} className="text-rose-600">
                      Row {err.row}: {err.error}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h2 className="text-xl font-black text-slate-900 tracking-tight">Import &amp; Export</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Bulk import leads and clients from Excel/CSV, export accessible data, and download sample templates with instructions.
        </p>
      </div>

      {message && (
        <div
          className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
            message.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {message.type === 'error' ? <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /> : <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />}
          <span>{message.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <DataCard
          entity="leads"
          title="Leads"
          description="Import leads with client details, brand, stage, source/channel, developer and assignee. Existing lead numbers update the matching lead."
          count={leads.length}
        />
        <DataCard
          entity="clients"
          title="Clients"
          description="Import or update clients by email. Assign brand, source/channel and developer in the same file."
          count={clients.length}
        />
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Receipt className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Invoices</h3>
            <p className="text-xs text-slate-500">Export invoice tracking data including brand, developer, payment and balance information.</p>
            <p className="text-[11px] text-slate-400 mt-1">{invoices.length} accessible invoice(s)</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => exportData('invoices', 'xlsx')}
            disabled={busy !== null}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> Export Excel
          </button>
          <button
            onClick={() => exportData('invoices', 'csv')}
            disabled={busy !== null}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 leading-relaxed flex gap-2">
        <ArrowDownToLine className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold text-slate-800">Import tips</p>
          <p className="mt-0.5">
            Download the sample Excel first — it includes two example rows plus an “Instructions” sheet with the current brands, stages, sources/channels, developers and salespeople. Header names are matched case-insensitively; column order does not matter. Existing clients are matched by email, existing leads by Lead Number. The first sheet is read.
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-slate-500"><ArrowUpFromLine className="w-3.5 h-3.5" /> Accepted formats: .xlsx, .xls and .csv (maximum 8MB, 2000 rows per import).</p>
        </div>
      </div>
    </div>
  );
};
