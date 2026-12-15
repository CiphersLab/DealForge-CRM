import { handleApi, readJson } from '@/server/http';
import { requireApiUser } from '@/server/authz';
import { updateAISettings } from '@/server/admin';

export async function PATCH(req: Request) {
  return handleApi(async () => {
    const user = await requireApiUser();
    return updateAISettings(user, await readJson(req));
  });
}
