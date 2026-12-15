import { handleApi } from '@/server/http';
import { requireApiUser } from '@/server/authz';
import { archiveLead } from '@/server/leads';

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleApi(async () => {
    const user = await requireApiUser();
    const { id } = await params;
    return archiveLead(user, id);
  });
}
