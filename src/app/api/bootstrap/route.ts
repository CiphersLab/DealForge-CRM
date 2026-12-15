import { handleApi } from '@/server/http';
import { requireApiUser } from '@/server/authz';
import { getSnapshot } from '@/server/snapshot';

export async function GET() {
  return handleApi(async () => {
    const user = await requireApiUser();
    return getSnapshot(user);
  });
}
