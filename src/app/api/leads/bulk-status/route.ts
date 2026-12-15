import { handleApi, readJson } from '@/server/http';
import { requireApiUser } from '@/server/authz';
import { bulkUpdateLeadStatus } from '@/server/leads';

export async function POST(req: Request) {
  return handleApi(async () => {
    const user = await requireApiUser();
    const body = await readJson(req);
    await bulkUpdateLeadStatus(user, body.leadIds, String(body.statusId || ''));
    return { ok: true };
  });
}
