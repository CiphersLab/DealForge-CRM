import { handleApi, readJson } from '@/server/http';
import { requireApiUser } from '@/server/authz';
import { createLead } from '@/server/leads';

export async function POST(req: Request) {
  return handleApi(async () => {
    const user = await requireApiUser();
    const body = await readJson(req);
    const leadData = (body.leadData && typeof body.leadData === 'object' ? body.leadData : {}) as Record<string, unknown>;
    const clientData = (body.clientData && typeof body.clientData === 'object' ? body.clientData : {}) as Record<string, unknown>;
    return createLead(user, leadData, clientData);
  });
}
