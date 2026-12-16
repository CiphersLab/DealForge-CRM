import * as XLSX from 'xlsx';
import { prisma } from '@/lib/prisma';
import { newId } from '@/lib/ids';
import { ApiError } from '@/server/authz';
import { addActivity, addNotification, nextSequence, recordAudit } from '@/server/audit';
import { getDefaultStage } from '@/server/stages';
import { canViewAllLeads, hasPermission } from '@/lib/permissions';
import type { User as CrmUser } from '@/types/crm';

export type ExportEntity = 'leads' | 'clients' | 'invoices';
export type ImportEntity = 'leads' | 'clients';

const norm = (value: unknown) => String(value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

function normalizeRow(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) out[norm(key)] = value;
  return out;
}

function getRaw(row: Record<string, unknown>, ...keys: string[]): unknown {
  for (const key of keys) {
    const value = row[norm(key)];
    if (value !== undefined && value !== null && String(value).trim() !== '') return value;
  }
  return '';
}

function getText(row: Record<string, unknown>, ...keys: string[]): string {
  const value = getRaw(row, ...keys);
  if (value instanceof Date) return value.toISOString();
  return String(value ?? '').trim();
}

function getNumber(row: Record<string, unknown>, fallback: number, ...keys: string[]): number {
  const value = getRaw(row, ...keys);
  if (value === '') return fallback;
  const cleaned = typeof value === 'number' ? value : Number(String(value).replace(/[^0-9.\-]/g, ''));
  return Number.isFinite(cleaned) ? cleaned : fallback;
}

function isoDate(value: Date | string | undefined | null): string {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
}

function mapByKeys<T extends { name: string }>(items: T[], extra?: (item: T) => string[]) {
  const map = new Map<string, T>();
  for (const item of items) {
    map.set(norm(item.name), item);
    const extras = extra ? extra(item) : [];
    for (const extraKey of extras) if (extraKey) map.set(norm(extraKey), item);
  }
  return map;
}

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

interface SheetData {
  headers: string[];
  rows: (string | number)[][];
}

export async function exportLeads(user: CrmUser): Promise<SheetData> {
  if (!hasPermission(user.role, 'leads:view')) throw new ApiError(403, 'Your role cannot export leads.');
  const scoped = canViewAllLeads(user.role) ? {} : { assignedToId: user.id };
  const [leads, users, brands, developers, countries] = await Promise.all([
    prisma.lead.findMany({
      where: scoped,
      include: { client: true, source: true, status: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.user.findMany({ select: { id: true, name: true, email: true } }),
    prisma.brand.findMany(),
    prisma.developer.findMany(),
    prisma.country.findMany(),
  ]);
  const headers = [
    'Lead Number',
    'Title',
    'Client Name',
    'Company Name',
    'Client Email',
    'Client Phone',
    'Country',
    'City',
    'Brand',
    'Pipeline Stage',
    'Source / Channel',
    'Developer',
    'Assigned To',
    'Priority',
    'Expected Value',
    'Currency',
    'Description',
    'Notes',
    'Created At',
  ];
  const rows = leads.map((lead) => {
    const country = countries.find((c) => c.id === lead.client.countryId);
    const brand = brands.find((b) => b.id === (lead.brandId || lead.client.brandId));
    const developer = developers.find((d) => d.id === lead.client.developerId);
    const assignee = users.find((u) => u.id === lead.assignedToId);
    return [
      lead.leadNumber,
      lead.title,
      lead.client.name,
      lead.client.companyName,
      lead.client.email,
      lead.client.phone,
      country ? `${country.name} (${country.code})` : '',
      lead.client.city,
      brand?.name || '',
      lead.status.name,
      lead.source.name,
      developer?.name || '',
      assignee?.email || '',
      lead.priority,
      lead.expectedValue,
      lead.currency,
      lead.description,
      lead.notes,
      isoDate(lead.createdAt),
    ];
  });
  return { headers, rows };
}

export async function exportClients(user: CrmUser): Promise<SheetData> {
  if (!hasPermission(user.role, 'leads:view')) throw new ApiError(403, 'Your role cannot export clients.');
  const scoped = canViewAllLeads(user.role)
    ? {}
    : { leads: { some: { assignedToId: user.id } } };
  const [clients, countries, brands, developers, sources] = await Promise.all([
    prisma.client.findMany({ where: scoped, orderBy: { createdAt: 'desc' } }),
    prisma.country.findMany(),
    prisma.brand.findMany(),
    prisma.developer.findMany(),
    prisma.channelSource.findMany(),
  ]);
  const headers = [
    'Client Name',
    'Company Name',
    'Email',
    'Phone',
    'WhatsApp',
    'Country',
    'City',
    'Timezone',
    'Preferred Language',
    'Brand',
    'Source / Channel',
    'Developer',
    'Billing Email',
    'Billing Address',
    'Tax ID',
    'Notes',
    'Created At',
  ];
  const rows = clients.map((client) => {
    const country = countries.find((c) => c.id === client.countryId);
    const brand = brands.find((b) => b.id === client.brandId);
    const developer = developers.find((d) => d.id === client.developerId);
    const source = sources.find((s) => s.id === client.sourceId);
    return [
      client.name,
      client.companyName,
      client.email,
      client.phone,
      client.whatsapp,
      country ? `${country.name} (${country.code})` : '',
      client.city,
      client.timezone,
      client.preferredLanguage,
      brand?.name || '',
      source?.name || '',
      developer?.name || '',
      client.billingEmail || '',
      client.billingAddress || '',
      client.taxId || '',
      client.notes,
      isoDate(client.createdAt),
    ];
  });
  return { headers, rows };
}

export async function exportInvoices(user: CrmUser): Promise<SheetData> {
  if (!hasPermission(user.role, 'invoices:view')) throw new ApiError(403, 'Your role cannot export invoices.');
  let where: Record<string, unknown> = {};
  if (!canViewAllLeads(user.role)) {
    const myLeads = await prisma.lead.findMany({ where: { assignedToId: user.id }, select: { id: true, clientId: true } });
    const leadIds = myLeads.map((l) => l.id);
    const clientIds = Array.from(new Set(myLeads.map((l) => l.clientId)));
    where = { OR: [{ leadId: { in: leadIds } }, { clientId: { in: clientIds } }] };
  }
  const [invoices, brands, developers, plans, milestones] = await Promise.all([
    prisma.invoice.findMany({
      where,
      include: { client: true, lead: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.brand.findMany(),
    prisma.developer.findMany(),
    prisma.billingPlan.findMany(),
    prisma.milestone.findMany(),
  ]);
  const headers = [
    'Invoice Number',
    'Brand',
    'Client Company',
    'Client Name',
    'Developer',
    'Title',
    'Status',
    'Issue Date',
    'Due Date',
    'Currency',
    'Subtotal',
    'Discount',
    'Tax',
    'Total',
    'Amount Paid',
    'Balance Due',
    'Sent At',
    'Paid At',
    'Plan',
    'Milestone',
    'Notes',
  ];
  const rows = invoices.map((inv) => {
    const brand = brands.find((b) => b.id === inv.brandId);
    const developer = developers.find((d) => d.id === inv.client.developerId);
    const plan = plans.find((p) => p.id === inv.planId);
    const milestone = milestones.find((m) => m.id === inv.milestoneId);
    return [
      inv.invoiceNumber,
      brand?.name || '',
      inv.client.companyName,
      inv.client.name,
      developer?.name || '',
      inv.title,
      inv.status,
      isoDate(inv.issueDate),
      isoDate(inv.dueDate),
      inv.currency,
      inv.subtotal,
      inv.discount,
      inv.tax,
      inv.total,
      inv.amountPaid,
      Math.max(0, Math.round((inv.total - inv.amountPaid) * 100) / 100),
      isoDate(inv.sentAt),
      isoDate(inv.paidAt),
      plan?.name || '',
      milestone?.title || '',
      inv.notes,
    ];
  });
  return { headers, rows };
}

function sheetFromData(data: SheetData): XLSX.WorkSheet {
  const aoa = [data.headers, ...data.rows];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = data.headers.map((h) => ({ wch: Math.max(14, Math.min(36, h.length + 6)) }));
  return ws;
}

export function buildExportFile(data: SheetData, format: 'xlsx' | 'csv'): { buffer: Buffer; contentType: string; extension: string } {
  const ws = sheetFromData(data);
  if (format === 'csv') {
    const csv = XLSX.utils.sheet_to_csv(ws);
    return { buffer: Buffer.from(csv, 'utf8'), contentType: 'text/csv; charset=utf-8', extension: 'csv' };
  }
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data');
  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  return {
    buffer,
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    extension: 'xlsx',
  };
}

// ---------------------------------------------------------------------------
// Import templates (sample Excel / CSV)
// ---------------------------------------------------------------------------

const LEAD_IMPORT_HEADERS = [
  'Lead Number',
  'Title',
  'Client Name',
  'Company Name',
  'Client Email',
  'Client Phone',
  'Country',
  'City',
  'Brand',
  'Pipeline Stage',
  'Source / Channel',
  'Developer',
  'Assigned To',
  'Priority',
  'Expected Value',
  'Currency',
  'Description',
  'Notes',
];

const CLIENT_IMPORT_HEADERS = [
  'Client Name',
  'Company Name',
  'Email',
  'Phone',
  'WhatsApp',
  'Country',
  'City',
  'Timezone',
  'Preferred Language',
  'Brand',
  'Source / Channel',
  'Developer',
  'Billing Email',
  'Billing Address',
  'Tax ID',
  'Notes',
];

export async function buildImportTemplate(entity: ImportEntity, format: 'xlsx' | 'csv') {
  const [brands, stages, sources, developers, users, countries, defaultBrand, defaultStage, defaultSource] =
    await Promise.all([
      prisma.brand.findMany({ where: { active: true }, orderBy: { order: 'asc' } }),
      prisma.leadStatus.findMany({ where: { active: true }, orderBy: { stageOrder: 'asc' } }),
      prisma.channelSource.findMany({ where: { active: true }, orderBy: { order: 'asc' } }),
      prisma.developer.findMany({ where: { active: true }, orderBy: { order: 'asc' } }),
      prisma.user.findMany({ where: { status: 'ACTIVE' }, select: { name: true, email: true, role: true } }),
      prisma.country.findMany(),
      prisma.brand.findFirst({ where: { isDefault: true } }),
      getDefaultStage(prisma),
      prisma.channelSource.findFirst({ where: { active: true }, orderBy: { order: 'asc' } }),
    ]);

  const brand = defaultBrand || brands[0];
  const stage = defaultStage || stages[0];
  const source = defaultSource || sources[0];
  const developer = developers[0];
  const country = countries[0];
  const salesperson = users.find((u) => u.role === 'SALES') || users[0];

  let headers: string[];
  let sampleRows: (string | number)[][];
  let sheetName: string;
  let instructions: string[][];

  if (entity === 'leads') {
    headers = LEAD_IMPORT_HEADERS;
    sheetName = 'Leads Import';
    sampleRows = [
      [
        '',
        'Acme Website Redesign',
        'Jordan Blake',
        'Acme Industries',
        'jordan.blake@acme.example',
        '+1 555 010 2233',
        country ? `${country.name} (${country.code})` : 'United States (US)',
        'New York',
        brand?.name || '',
        stage?.name || 'NEW',
        source?.name || 'Website Form',
        developer?.name || '',
        salesperson?.email || '',
        'HIGH',
        12500,
        'USD',
        'Complete redesign of the marketing website and client portal.',
        'Imported from trade show list.',
      ],
      [
        '',
        'Mobile App Phase 2',
        'Priya Nair',
        'Northwind Logistics',
        'priya.nair@northwind.example',
        '+44 20 7946 0999',
        'United Kingdom (GB)',
        'London',
        brand?.name || '',
        stage?.name || 'NEW',
        source?.name || 'Partner Referral',
        developer?.name || '',
        salesperson?.email || '',
        'MEDIUM',
        20000,
        'USD',
        'Phase 2 of the logistics mobile application.',
        '',
      ],
    ];
    instructions = [
      ['Field', 'Required', 'Description / Allowed values'],
      ['Lead Number', 'No', 'Leave blank to create a new lead. If it matches an existing lead number, that lead is updated.'],
      ['Title', 'No', 'Lead title. Defaults to “Company Name - Project Scope”.'],
      ['Client Name', 'Yes*', 'Primary contact person. *At least Client Name or Company Name is required.'],
      ['Company Name', 'Yes*', 'Client company name.'],
      ['Client Email', 'No', 'Used to match an existing client; otherwise a new client is created.'],
      ['Client Phone', 'No', 'Client phone number.'],
      ['Country', 'No', 'Country name or 2-letter code (e.g. “United Kingdom (GB)” or “GB”). Defaults to the first country.'],
      ['City', 'No', 'Client city.'],
      ['Brand', 'No', `Brand name or code. Options: ${brands.map((b) => b.name).join(', ') || '—'}. Defaults to the default brand.`],
      ['Pipeline Stage', 'No', `Stage name or code. Options: ${stages.map((s) => s.name).join(', ') || '—'}. Defaults to the default stage.`],
      ['Source / Channel', 'No', `Channel/source name or code. Options: ${sources.map((s) => s.name).join(', ') || '—'}.`],
      ['Developer', 'No', `Developer name or email. Options: ${developers.map((d) => d.name).join(', ') || '—'}. Leave blank for unassigned.`],
      ['Assigned To', 'No', 'Salesperson email or name. Admin/Manager can assign anyone; Sales users are always assigned to themselves.'],
      ['Priority', 'No', 'LOW, MEDIUM, HIGH or URGENT. Defaults to MEDIUM.'],
      ['Expected Value', 'No', 'Numeric expected contract value. Defaults to 5000.'],
      ['Currency', 'No', '3-letter currency code, e.g. USD, EUR, GBP.'],
      ['Description', 'No', 'Lead description / requirements.'],
      ['Notes', 'No', 'Internal notes.'],
      ['', '', ''],
      ['Accepted file formats', '', 'Excel (.xlsx) or CSV (.csv). The first sheet is read; column order does not matter but header names should match.'],
    ];
  } else {
    headers = CLIENT_IMPORT_HEADERS;
    sheetName = 'Clients Import';
    sampleRows = [
      [
        'Jordan Blake',
        'Acme Industries',
        'jordan.blake@acme.example',
        '+1 555 010 2233',
        '+1 555 010 2233',
        country ? `${country.name} (${country.code})` : 'United States (US)',
        'New York',
        'EST (UTC-5)',
        'English',
        brand?.name || '',
        source?.name || 'Website Form',
        developer?.name || '',
        'billing@acme.example',
        '100 Main Street, New York, NY',
        'US-EIN-00-0000000',
        'Key account.',
      ],
      [
        'Priya Nair',
        'Northwind Logistics',
        'priya.nair@northwind.example',
        '+44 20 7946 0999',
        '+44 20 7946 0999',
        'United Kingdom (GB)',
        'London',
        'GMT (UTC+0)',
        'English',
        brand?.name || '',
        source?.name || 'Partner Referral',
        developer?.name || '',
        'accounts@northwind.example',
        '1 Fleet Street, London',
        '',
        '',
      ],
    ];
    instructions = [
      ['Field', 'Required', 'Description / Allowed values'],
      ['Client Name', 'Yes*', 'Primary contact person. *At least Client Name or Company Name is required.'],
      ['Company Name', 'Yes*', 'Client company name.'],
      ['Email', 'No', 'If an existing client has this email, it is updated; otherwise a new client is created.'],
      ['Phone', 'No', 'Phone number.'],
      ['WhatsApp', 'No', 'WhatsApp number (defaults to Phone).'],
      ['Country', 'No', 'Country name or 2-letter code.'],
      ['City', 'No', 'City.'],
      ['Timezone', 'No', 'Free-text timezone, e.g. “EST (UTC-5)”.'],
      ['Preferred Language', 'No', 'e.g. English.'],
      ['Brand', 'No', `Brand name or code. Options: ${brands.map((b) => b.name).join(', ') || '—'}.`],
      ['Source / Channel', 'No', 'Any active entry from Settings → Channels & Sources.'],
      ['Developer', 'No', `Developer name or email. Options: ${developers.map((d) => d.name).join(', ') || '—'}.`],
      ['Billing Email', 'No', 'Email used for invoices.'],
      ['Billing Address', 'No', 'Address printed on invoices.'],
      ['Tax ID', 'No', 'Tax / VAT / GST ID.'],
      ['Notes', 'No', 'Internal notes.'],
      ['', '', ''],
      ['Accepted file formats', '', 'Excel (.xlsx) or CSV (.csv).'],
    ];
  }

  const ws = sheetFromData({ headers, rows: sampleRows });
  const safeName = entity === 'leads' ? 'dealforge-leads-import-sample' : 'dealforge-clients-import-sample';

  if (format === 'csv') {
    const csv = XLSX.utils.sheet_to_csv(ws);
    return {
      buffer: Buffer.from(csv, 'utf8'),
      contentType: 'text/csv; charset=utf-8',
      extension: 'csv',
      filename: `${safeName}.csv`,
    };
  }

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  const infoWs = XLSX.utils.aoa_to_sheet(instructions);
  infoWs['!cols'] = [{ wch: 22 }, { wch: 12 }, { wch: 110 }];
  XLSX.utils.book_append_sheet(wb, infoWs, 'Instructions');
  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  return {
    buffer,
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    extension: 'xlsx',
    filename: `${safeName}.xlsx`,
  };
}

// ---------------------------------------------------------------------------
// Import parsing
// ---------------------------------------------------------------------------

export function parseSpreadsheet(buffer: Buffer): Record<string, unknown>[] {
  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true });
  } catch {
    throw new ApiError(400, 'Could not read the file. Upload a valid .xlsx, .xls or .csv file.');
  }
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new ApiError(400, 'The spreadsheet has no sheets.');
  const sheet = workbook.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '', raw: true });
  return rawRows.map(normalizeRow).filter((row) => Object.values(row).some((v) => String(v ?? '').trim() !== ''));
}

export interface ImportSummary {
  total: number;
  created: number;
  updated: number;
  failed: number;
  errors: { row: number; error: string }[];
}

interface MasterMaps {
  users: { id: string; name: string; email: string; role: string; status: string }[];
  countries: { id: string; name: string; code: string }[];
  brands: { id: string; name: string; code: string; isDefault: boolean; active: boolean }[];
  stages: { id: string; name: string; code: string; isDefault: boolean; active: boolean }[];
  sources: { id: string; name: string; code: string; active: boolean; amount?: number }[];
  developers: { id: string; name: string; email: string; active: boolean }[];
}

async function loadMasters(): Promise<MasterMaps> {
  const [users, countries, brands, stages, sources, developers] = await Promise.all([
    prisma.user.findMany({ where: { status: 'ACTIVE' }, select: { id: true, name: true, email: true, role: true, status: true } }),
    prisma.country.findMany({ select: { id: true, name: true, code: true } }),
    prisma.brand.findMany({ select: { id: true, name: true, code: true, isDefault: true, active: true } }),
    prisma.leadStatus.findMany({ select: { id: true, name: true, code: true, isDefault: true, active: true } }),
    prisma.channelSource.findMany({ select: { id: true, name: true, code: true, active: true } }),
    prisma.developer.findMany({ select: { id: true, name: true, email: true, active: true } }),
  ]);
  return { users, countries, brands, stages, sources, developers };
}

function resolveCountry(masters: MasterMaps, value: string) {
  if (!value) return masters.countries[0];
  const needle = norm(value).replace(/^.*\(([a-z0-9]+)\)$/, '$1');
  return (
    masters.countries.find((c) => norm(c.code) === norm(value) || norm(c.name) === norm(value) || norm(c.code) === needle) ||
    masters.countries.find((c) => norm(value).includes(norm(c.name)) || norm(value).includes(norm(c.code)))
  );
}

export async function importLeads(user: CrmUser, rawRows: Record<string, unknown>[]): Promise<ImportSummary> {
  if (!hasPermission(user.role, 'leads:create')) throw new ApiError(403, 'Your role cannot import leads.');
  if (rawRows.length > 2000) throw new ApiError(400, 'Too many rows in one import (maximum 2000).');
  const masters = await loadMasters();
  const summary: ImportSummary = { total: rawRows.length, created: 0, updated: 0, failed: 0, errors: [] };
  const canAssign = hasPermission(user.role, 'leads:assign');
  const defaultBrand = masters.brands.find((b) => b.isDefault && b.active) || masters.brands.find((b) => b.active);
  const defaultStage = masters.stages.find((s) => s.isDefault && s.active) || masters.stages.find((s) => s.active);
  const defaultSource = masters.sources.find((s) => s.active);
  const defaultChannel = await prisma.channelSource.findFirst({ where: { active: true, canBeChannel: true }, orderBy: { order: 'asc' } });
  const defaultService = await prisma.serviceType.findFirst({ where: { active: true } });

  for (let i = 0; i < rawRows.length; i += 1) {
    const row = rawRows[i];
    const rowNumber = i + 2; // header is row 1
    let wasUpdate = false;
    try {
      const companyName = getText(row, 'Company Name', 'Company', 'CompanyName');
      const clientName = getText(row, 'Client Name', 'Client', 'Contact Name', 'Contact');
      if (!companyName && !clientName) throw new Error('Company Name or Client Name is required.');
      const email = getText(row, 'Client Email', 'Email', 'Email Address', 'ClientEmail').toLowerCase();

      const brandText = getText(row, 'Brand', 'Business');
      const brand = brandText
        ? masters.brands.find((b) => b.active && (norm(b.name) === norm(brandText) || norm(b.code) === norm(brandText)))
        : defaultBrand;
      if (!brand) throw new Error(brandText ? `Unknown or inactive brand "${brandText}".` : 'No active brand exists.');

      const stageText = getText(row, 'Pipeline Stage', 'Stage', 'Status', 'Lead Status');
      const stage = stageText
        ? masters.stages.find((s) => s.active && (norm(s.name) === norm(stageText) || norm(s.code) === norm(stageText)))
        : defaultStage;
      if (!stage) throw new Error(stageText ? `Unknown or inactive pipeline stage "${stageText}".` : 'No active stage exists.');

      const sourceText = getText(row, 'Source / Channel', 'Source', 'Channel', 'Lead Source', 'SourceChannel');
      const source = sourceText
        ? masters.sources.find((s) => s.active && (norm(s.name) === norm(sourceText) || norm(s.code) === norm(sourceText)))
        : defaultSource;
      if (!source) throw new Error(sourceText ? `Unknown or inactive source/channel "${sourceText}".` : 'No active source/channel exists.');

      const devText = getText(row, 'Developer', 'Assigned Developer');
      let developerId: string | null | undefined;
      if (devText) {
        const dev = masters.developers.find(
          (d) => d.active && (norm(d.name) === norm(devText) || norm(d.email) === norm(devText))
        );
        if (!dev) throw new Error(`Unknown or inactive developer "${devText}".`);
        developerId = dev.id;
      }

      const country = resolveCountry(masters, getText(row, 'Country', 'Country Code', 'CountryCode'));
      if (!country) throw new Error(`Unknown country "${getText(row, 'Country')}".`);

      const assigneeText = getText(row, 'Assigned To', 'Salesperson', 'Owner', 'Assigned To Email');
      let assignee = masters.users.find((u) => norm(u.email) === norm(assigneeText) || norm(u.name) === norm(assigneeText));
      if (!canAssign) assignee = user as unknown as MasterMaps['users'][number];
      if (!assignee) throw new Error(`Unknown salesperson "${assigneeText}".`);

      const priorityText = getText(row, 'Priority').toUpperCase();
      const priority = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'].includes(priorityText) ? priorityText : 'MEDIUM';
      const expectedValue = Math.max(0, getNumber(row, 5000, 'Expected Value', 'Value', 'Expected Contract Value'));
      const currency = (getText(row, 'Currency') || 'USD').toUpperCase().slice(0, 3);
      const title = getText(row, 'Title', 'Lead Title') || `${companyName || clientName} - Project Scope`;
      const description = getText(row, 'Description');
      const notes = getText(row, 'Notes');
      const leadNumberInput = getText(row, 'Lead Number', 'LeadNumber', 'Lead ID').toUpperCase();
      const city = getText(row, 'City') || 'Headquarters';
      const phone = getText(row, 'Client Phone', 'Phone') || '+1 555-0000';

      await prisma.$transaction(async (tx) => {
        const existingLead = leadNumberInput
          ? await tx.lead.findUnique({ where: { leadNumber: leadNumberInput } })
          : null;
        if (existingLead && !canViewAllLeads(user.role) && existingLead.assignedToId !== user.id) {
          throw new Error(`Lead ${leadNumberInput} is not assigned to you and cannot be updated.`);
        }
        if (existingLead) wasUpdate = true;

        let clientId: string;
        const existingClient = email ? await tx.client.findFirst({ where: { email } }) : null;
        if (existingClient) {
          clientId = existingClient.id;
          await tx.client.update({
            where: { id: clientId },
            data: {
              ...(clientName ? { name: clientName } : {}),
              ...(companyName ? { companyName } : {}),
              countryId: country.id,
              city,
              phone,
              brandId: brand.id,
              sourceId: source.id,
              ...(developerId !== undefined ? { developerId } : {}),
            },
          });
        } else {
          clientId = newId('client');
          await tx.client.create({
            data: {
              id: clientId,
              name: clientName || companyName,
              companyName: companyName || clientName,
              countryId: country.id,
              city,
              timezone: getText(row, 'Timezone') || 'UTC',
              email: email || `client-${clientId.slice(-6)}@example.com`,
              phone,
              whatsapp: phone,
              preferredLanguage: getText(row, 'Preferred Language') || 'English',
              notes: '',
              brandId: brand.id,
              developerId: developerId || undefined,
              sourceId: source.id,
            },
          });
        }

        if (existingLead) {
          await tx.lead.update({
            where: { id: existingLead.id },
            data: {
              title,
              clientId,
              brandId: brand.id,
              sourceId: source.id,
              assignedToId: assignee!.id,
              statusId: stage.id,
              priority: priority as 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT',
              expectedValue,
              currency,
              description,
              notes,
              updatedAt: new Date(),
            },
          });
          await addActivity(tx, existingLead.id, user.id, 'NOTE', `Lead updated via spreadsheet import by ${user.name}`);
          await recordAudit(tx, user, 'IMPORT_UPDATE_LEAD', 'LEAD', existingLead.id, existingLead.leadNumber, existingLead.leadNumber);
        } else {
          const seq = await nextSequence(tx, 'lead');
          const leadNumber = `LEAD-${1000 + seq}`;
          const leadId = newId('lead');
          const now = new Date();
          await tx.lead.create({
            data: {
              id: leadId,
              leadNumber,
              title,
              clientId,
              brandId: brand.id,
              serviceId: defaultService?.id || 'srv-webapp',
              sourceId: source.id,
              assignedToId: assignee!.id,
              statusId: stage.id,
              priority: priority as 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT',
              expectedValue,
              currency,
              description,
              notes,
              leadHitAt: now,
              createdAt: now,
              updatedAt: now,
              archived: false,
            },
          });
          if (defaultChannel) {
            await tx.conversation.create({
              data: { id: `conv-${leadId}`, leadId, channelId: defaultChannel.id, startedAt: now },
            });
          }
          await addActivity(tx, leadId, user.id, 'CREATED', `Lead imported by ${user.name} (${companyName || clientName})`, '', leadNumber);
          await recordAudit(tx, user, 'IMPORT_CREATE_LEAD', 'LEAD', leadId, '', leadNumber);
          if (assignee!.id !== user.id) {
            await addNotification(
              tx,
              assignee!.id,
              'NEW_LEAD',
              'New Lead Assigned',
              `Lead ${leadNumber} (${companyName || clientName}) was assigned to you via import.`,
              leadId
            );
          }
        }
      });
      if (wasUpdate) summary.updated += 1;
      else summary.created += 1;
    } catch (error) {
      summary.failed += 1;
      summary.errors.push({ row: rowNumber, error: error instanceof Error ? error.message : 'Import failed.' });
    }
  }
  return summary;
}

export async function importClients(user: CrmUser, rawRows: Record<string, unknown>[]): Promise<ImportSummary> {
  if (!hasPermission(user.role, 'leads:create')) throw new ApiError(403, 'Your role cannot import clients.');
  if (rawRows.length > 2000) throw new ApiError(400, 'Too many rows in one import (maximum 2000).');
  const masters = await loadMasters();
  const summary: ImportSummary = { total: rawRows.length, created: 0, updated: 0, failed: 0, errors: [] };
  const defaultBrand = masters.brands.find((b) => b.isDefault && b.active) || masters.brands.find((b) => b.active);
  const defaultSource = masters.sources.find((s) => s.active);

  for (let i = 0; i < rawRows.length; i += 1) {
    const row = rawRows[i];
    const rowNumber = i + 2;
    let existed = false;
    try {
      const companyName = getText(row, 'Company Name', 'Company', 'CompanyName');
      const clientName = getText(row, 'Client Name', 'Client', 'Contact Name', 'Contact');
      if (!companyName && !clientName) throw new Error('Company Name or Client Name is required.');
      const email = getText(row, 'Email', 'Client Email', 'Email Address').toLowerCase();

      const brandText = getText(row, 'Brand', 'Business');
      const brand = brandText
        ? masters.brands.find((b) => b.active && (norm(b.name) === norm(brandText) || norm(b.code) === norm(brandText)))
        : defaultBrand;
      if (!brand) throw new Error(brandText ? `Unknown or inactive brand "${brandText}".` : 'No active brand exists.');

      const sourceText = getText(row, 'Source / Channel', 'Source', 'Channel');
      const source = sourceText
        ? masters.sources.find((s) => s.active && (norm(s.name) === norm(sourceText) || norm(s.code) === norm(sourceText)))
        : defaultSource;
      if (!source) throw new Error(sourceText ? `Unknown or inactive source/channel "${sourceText}".` : 'No active source/channel exists.');

      const devText = getText(row, 'Developer', 'Assigned Developer');
      let developerId: string | null | undefined;
      if (devText) {
        const dev = masters.developers.find(
          (d) => d.active && (norm(d.name) === norm(devText) || norm(d.email) === norm(devText))
        );
        if (!dev) throw new Error(`Unknown or inactive developer "${devText}".`);
        developerId = dev.id;
      }

      const country = resolveCountry(masters, getText(row, 'Country', 'Country Code', 'CountryCode'));
      if (!country) throw new Error(`Unknown country "${getText(row, 'Country')}".`);
      const phone = getText(row, 'Phone', 'Client Phone') || '+1 555-0000';
      const city = getText(row, 'City') || 'Headquarters';

      await prisma.$transaction(async (tx) => {
        const existing = email ? await tx.client.findFirst({ where: { email } }) : null;
        if (existing) {
          existed = true;
          await tx.client.update({
            where: { id: existing.id },
            data: {
              ...(clientName ? { name: clientName } : {}),
              ...(companyName ? { companyName } : {}),
              countryId: country.id,
              city,
              timezone: getText(row, 'Timezone') || existing.timezone,
              phone,
              whatsapp: getText(row, 'WhatsApp') || phone,
              preferredLanguage: getText(row, 'Preferred Language') || existing.preferredLanguage,
              notes: getText(row, 'Notes'),
              brandId: brand.id,
              sourceId: source.id,
              ...(developerId !== undefined ? { developerId } : {}),
              ...(getText(row, 'Billing Email') ? { billingEmail: getText(row, 'Billing Email') } : {}),
              ...(getText(row, 'Billing Address') ? { billingAddress: getText(row, 'Billing Address') } : {}),
              ...(getText(row, 'Tax ID') ? { taxId: getText(row, 'Tax ID') } : {}),
              updatedAt: new Date(),
            },
          });
          await recordAudit(tx, user, 'IMPORT_UPDATE_CLIENT', 'LEAD', existing.id, '', existing.companyName);
        } else {
          const clientId = newId('client');
          await tx.client.create({
            data: {
              id: clientId,
              name: clientName || companyName,
              companyName: companyName || clientName,
              countryId: country.id,
              city,
              timezone: getText(row, 'Timezone') || 'UTC',
              email: email || `client-${clientId.slice(-6)}@example.com`,
              phone,
              whatsapp: getText(row, 'WhatsApp') || phone,
              preferredLanguage: getText(row, 'Preferred Language') || 'English',
              notes: getText(row, 'Notes'),
              brandId: brand.id,
              developerId: developerId || undefined,
              sourceId: source.id,
              billingEmail: getText(row, 'Billing Email') || undefined,
              billingAddress: getText(row, 'Billing Address') || undefined,
              taxId: getText(row, 'Tax ID') || undefined,
            },
          });
          await recordAudit(tx, user, 'IMPORT_CREATE_CLIENT', 'LEAD', clientId, '', companyName || clientName);
        }
      });
      if (existed) summary.updated += 1;
      else summary.created += 1;
    } catch (error) {
      summary.failed += 1;
      summary.errors.push({ row: rowNumber, error: error instanceof Error ? error.message : 'Import failed.' });
    }
  }
  return summary;
}
