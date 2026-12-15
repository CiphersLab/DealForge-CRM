import { handleApi, readJson } from '@/server/http';
import { requireApiUser } from '@/server/authz';
import { deletePackage, updatePackage } from '@/server/commercial';

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  return handleApi(async () => {
    const user = await requireApiUser();
    const { id } = await params;
    return updatePackage(user, id, await readJson(req));
  });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  return handleApi(async () => {
    const user = await requireApiUser();
    const { id } = await params;
    await deletePackage(user, id);
    return { ok: true };
  });
}
