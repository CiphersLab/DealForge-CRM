import { handleApi, readJson } from '@/server/http';
import { requireApiUser } from '@/server/authz';
import { saveUser } from '@/server/admin';

export async function POST(req: Request) {
  return handleApi(async () => {
    const user = await requireApiUser();
    const body = await readJson(req);
    return saveUser(user, { ...body, id: undefined });
  });
}
