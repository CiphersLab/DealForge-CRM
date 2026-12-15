import { handleApi, readJson } from '@/server/http';
import { requireApiUser } from '@/server/authz';
import { saveMeeting } from '@/server/activities';

export async function POST(req: Request) {
  return handleApi(async () => {
    const user = await requireApiUser();
    return saveMeeting(user, await readJson(req));
  });
}
