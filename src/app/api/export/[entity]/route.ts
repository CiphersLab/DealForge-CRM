import { requireApiUser } from '@/server/authz';
import {
  buildExportFile,
  exportClients,
  exportInvoices,
  exportLeads,
  type ExportEntity,
} from '@/server/importExport';

const EXPORTERS = {
  leads: exportLeads,
  clients: exportClients,
  invoices: exportInvoices,
} as const;

function isExportEntity(value: string): value is ExportEntity {
  return Object.prototype.hasOwnProperty.call(EXPORTERS, value);
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ entity: string }> }
) {
  try {
    const user = await requireApiUser();
    const { entity } = await params;
    if (!isExportEntity(entity)) {
      return Response.json({ error: 'Unknown export entity.' }, { status: 404 });
    }
    const url = new URL(req.url);
    const format = url.searchParams.get('format') === 'csv' ? 'csv' : 'xlsx';
    const data = await EXPORTERS[entity](user);
    const file = buildExportFile(data, format);
    const filename = `dealforge-${entity}-${new Date().toISOString().slice(0, 10)}.${file.extension}`;
    return new Response(new Uint8Array(file.buffer), {
      status: 200,
      headers: {
        'Content-Type': file.contentType,
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (error) {
    console.error('[export] failed:', error);
    const status = (error as { status?: number })?.status || 500;
    return Response.json(
      { error: error instanceof Error ? error.message : 'Export failed.' },
      { status }
    );
  }
}
