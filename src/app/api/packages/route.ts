import { handleApi, readJson } from '@/server/http';
import { requireApiUser } from '@/server/authz';
import { createPackage } from '@/server/commercial';

export async function POST(req: Request) {
  return handleApi(async () => {
    const user = await requireApiUser();
    return createPackage(user, await readJson(req));
  });
}
