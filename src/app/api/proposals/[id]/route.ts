import { handleApi } from '@/server/http';
import { requireApiUser } from '@/server/authz';
import { deleteProposal } from '@/server/commercial';

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleApi(async () => {
    const user = await requireApiUser();
    const { id } = await params;
    await deleteProposal(user, id);
    return { ok: true };
  });
}
