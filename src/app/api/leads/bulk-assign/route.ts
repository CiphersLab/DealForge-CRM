import { handleApi, readJson } from '@/server/http';
import { requireApiUser } from '@/server/authz';
import { bulkAssignLeads } from '@/server/leads';

export async function POST(req: Request) {
  return handleApi(async () => {
    const user = await requireApiUser();
    const body = await readJson(req);
    await bulkAssignLeads(user, body.leadIds, String(body.assignedToId || ''), String(body.reason || ''));
    return { ok: true };
  });
}
