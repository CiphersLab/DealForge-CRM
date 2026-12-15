import { requireApiUser, ApiError } from '@/server/authz';
import { hasPermission } from '@/lib/permissions';
import { buildImportTemplate, type ImportEntity } from '@/server/importExport';

function isImportEntity(value: string): value is ImportEntity {
  return value === 'leads' || value === 'clients';
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ entity: string }> }
) {
  try {
    const user = await requireApiUser();
    if (!hasPermission(user.role, 'leads:view')) throw new ApiError(403, 'No access to import templates.');
    const { entity } = await params;
    if (!isImportEntity(entity)) throw new ApiError(404, 'Unknown import entity.');
    const url = new URL(req.url);
    const format = url.searchParams.get('format') === 'csv' ? 'csv' : 'xlsx';
    const file = await buildImportTemplate(entity, format);
    return new Response(new Uint8Array(file.buffer), {
      status: 200,
      headers: {
        'Content-Type': file.contentType,
        'Content-Disposition': `attachment; filename="${file.filename}"`,
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (error) {
    const status = (error as { status?: number })?.status || 500;
    return Response.json(
      { error: error instanceof Error ? error.message : 'Template generation failed.' },
      { status }
    );
  }
}
