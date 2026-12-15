import { requireApiUser, ApiError } from '@/server/authz';
import { importClients, importLeads, parseSpreadsheet, type ImportEntity } from '@/server/importExport';

const MAX_FILE_SIZE = 8 * 1024 * 1024; // 8MB

function isImportEntity(value: string): value is ImportEntity {
  return value === 'leads' || value === 'clients';
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ entity: string }> }
) {
  try {
    const user = await requireApiUser();
    const { entity } = await params;
    if (!isImportEntity(entity)) throw new ApiError(404, 'Unknown import entity.');

    const formData = await req.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) throw new ApiError(400, 'Upload a CSV or Excel file.');
    if (file.size > MAX_FILE_SIZE) throw new ApiError(400, 'File is too large (maximum 8MB).');
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.xlsx') && !lower.endsWith('.xls') && !lower.endsWith('.csv')) {
      throw new ApiError(400, 'Unsupported file type. Upload .xlsx, .xls or .csv.');
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const rows = parseSpreadsheet(buffer);
    if (rows.length === 0) throw new ApiError(400, 'The file has no data rows.');

    const summary =
      entity === 'leads' ? await importLeads(user, rows) : await importClients(user, rows);
    return Response.json({ ok: true, entity, ...summary });
  } catch (error) {
    console.error('[import] failed:', error);
    const status = (error as { status?: number })?.status || 500;
    return Response.json(
      { error: error instanceof Error ? error.message : 'Import failed.' },
      { status }
    );
  }
}
