import { handleApi, readJson } from '@/server/http';
import { requireApiUser } from '@/server/authz';
import { sendInvoice } from '@/server/billing';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleApi(async () => {
    const user = await requireApiUser();
    const { id } = await params;
    const body: Record<string, unknown> = await readJson(req).catch(() => ({}));
    return sendInvoice(user, id, { manual: Boolean(body.manual) });
  });
}
