import { handleApi, readJson } from '@/server/http';
import { requireApiUser } from '@/server/authz';
import { updateInvoiceSettings } from '@/server/billing';

export async function PATCH(req: Request) {
  return handleApi(async () => {
    const user = await requireApiUser();
    return updateInvoiceSettings(user, await readJson(req));
  });
}
