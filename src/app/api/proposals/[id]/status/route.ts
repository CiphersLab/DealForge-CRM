import { handleApi, readJson } from '@/server/http';
import { requireApiUser } from '@/server/authz';
import { updateProposalStatus } from '@/server/commercial';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleApi(async () => {
    const user = await requireApiUser();
    const { id } = await params;
    const body = await readJson(req);
    return updateProposalStatus(user, id, body.status);
  });
}
