import { handleApi, readJson } from '@/server/http';
import { requireApiUser } from '@/server/authz';
import { createBillingPlan } from '@/server/billing';

export async function POST(req: Request) {
  return handleApi(async () => {
    const user = await requireApiUser();
    return createBillingPlan(user, await readJson(req));
  });
}
