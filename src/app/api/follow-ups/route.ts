import { handleApi, readJson } from '@/server/http';
import { requireApiUser } from '@/server/authz';
import { createFollowUp } from '@/server/activities';

export async function POST(req: Request) {
  return handleApi(async () => {
    const user = await requireApiUser();
    return createFollowUp(user, await readJson(req));
  });
}
