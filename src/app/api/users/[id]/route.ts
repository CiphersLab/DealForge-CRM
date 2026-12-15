import { handleApi, readJson } from '@/server/http';
import { requireApiUser } from '@/server/authz';
import { saveUser } from '@/server/admin';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleApi(async () => {
    const user = await requireApiUser();
    const { id } = await params;
    return saveUser(user, { ...(await readJson(req)), id });
  });
}
