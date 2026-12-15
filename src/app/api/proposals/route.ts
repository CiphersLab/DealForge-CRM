import { handleApi, readJson } from '@/server/http';
import { requireApiUser } from '@/server/authz';
import { createProposal } from '@/server/commercial';

export async function POST(req: Request) {
  return handleApi(async () => {
    const user = await requireApiUser();
    return createProposal(user, await readJson(req));
  });
}
