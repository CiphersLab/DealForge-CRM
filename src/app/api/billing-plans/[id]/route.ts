import { handleApi, readJson } from '@/server/http';
import { requireApiUser } from '@/server/authz';
import { updateBillingPlanStatus } from '@/server/billing';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleApi(async () => {
    const user = await requireApiUser();
    const { id } = await params;
    const body = await readJson(req);
    return updateBillingPlanStatus(user, id, body.action);
  });
}
