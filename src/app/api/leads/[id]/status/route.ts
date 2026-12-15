import { handleApi, readJson } from '@/server/http';
import { requireApiUser } from '@/server/authz';
import { changeLeadStatus } from '@/server/leads';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleApi(async () => {
    const user = await requireApiUser();
    const { id } = await params;
    const body = await readJson(req);
    return changeLeadStatus(user, id, String(body.statusId || ''), typeof body.notes === 'string' ? body.notes : undefined);
  });
}
