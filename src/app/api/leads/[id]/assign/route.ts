import { handleApi, readJson } from '@/server/http';
import { requireApiUser } from '@/server/authz';
import { reassignLead } from '@/server/leads';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleApi(async () => {
    const user = await requireApiUser();
    const { id } = await params;
    const body = await readJson(req);
    return reassignLead(user, id, String(body.assignedToId || ''), String(body.reason || ''));
  });
}
