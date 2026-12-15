import { handleApi, readJson } from '@/server/http';
import { requireApiUser } from '@/server/authz';
import { recordPayment } from '@/server/billing';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleApi(async () => {
    const user = await requireApiUser();
    const { id } = await params;
    return recordPayment(user, id, await readJson(req));
  });
}
