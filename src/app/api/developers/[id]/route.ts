import { handleApi, readJson } from '@/server/http';
import { requireApiUser } from '@/server/authz';
import { deleteDeveloper, saveDeveloper } from '@/server/admin';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleApi(async () => {
    const user = await requireApiUser();
    const { id } = await params;
    return saveDeveloper(user, { ...(await readJson(req)), id });
  });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleApi(async () => {
    const user = await requireApiUser();
    const { id } = await params;
    await deleteDeveloper(user, id);
    return { ok: true };
  });
}
