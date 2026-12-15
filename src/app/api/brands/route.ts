import { handleApi, readJson } from '@/server/http';
import { requireApiUser } from '@/server/authz';
import { saveBrand } from '@/server/admin';

export async function POST(req: Request) {
  return handleApi(async () => {
    const user = await requireApiUser();
    return saveBrand(user, await readJson(req));
  });
}
