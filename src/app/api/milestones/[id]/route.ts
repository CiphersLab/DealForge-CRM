import { handleApi, readJson } from '@/server/http';
import { requireApiUser } from '@/server/authz';
import { updateMilestoneStatus } from '@/server/billing';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleApi(async () => {
    const user = await requireApiUser();
    const { id } = await params;
    const body = await readJson(req);
    return updateMilestoneStatus(user, id, body.action);
  });
}
