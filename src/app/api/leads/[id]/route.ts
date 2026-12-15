import { handleApi, readJson } from '@/server/http';
import { requireApiUser } from '@/server/authz';
import { deleteLead, updateLead } from '@/server/leads';

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  return handleApi(async () => {
    const user = await requireApiUser();
    const { id } = await params;
    return updateLead(user, id, await readJson(req));
  });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  return handleApi(async () => {
    const user = await requireApiUser();
    const { id } = await params;
    await deleteLead(user, id);
    return { ok: true };
  });
}
