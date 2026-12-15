import { handleApi, readJson } from '@/server/http';
import { requireApiUser } from '@/server/authz';
import { createInvoice } from '@/server/billing';

export async function POST(req: Request) {
  return handleApi(async () => {
    const user = await requireApiUser();
    return createInvoice(user, await readJson(req));
  });
}
