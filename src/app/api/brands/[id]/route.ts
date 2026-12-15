import { handleApi, readJson } from '@/server/http';
import { requireApiUser } from '@/server/authz';
import { deleteBrand, saveBrand } from '@/server/admin';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleApi(async () => {
    const user = await requireApiUser();
    const { id } = await params;
    return saveBrand(user, { ...(await readJson(req)), id });
  });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleApi(async () => {
    const user = await requireApiUser();
    const { id } = await params;
    await deleteBrand(user, id);
    return { ok: true };
  });
}
