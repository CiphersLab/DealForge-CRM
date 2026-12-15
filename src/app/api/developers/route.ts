import { handleApi, readJson } from '@/server/http';
import { requireApiUser } from '@/server/authz';
import { saveDeveloper } from '@/server/admin';

export async function POST(req: Request) {
  return handleApi(async () => {
    const user = await requireApiUser();
    return saveDeveloper(user, await readJson(req));
  });
}
