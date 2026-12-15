import { handleApi, readJson } from '@/server/http';
import { requireApiUser } from '@/server/authz';
import { updateInvoiceDraft } from '@/server/billing';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleApi(async () => {
    const user = await requireApiUser();
    const { id } = await params;
    return updateInvoiceDraft(user, id, await readJson(req));
  });
}
