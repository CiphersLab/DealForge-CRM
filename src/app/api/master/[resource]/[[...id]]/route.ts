import { handleApi, readJson } from '@/server/http';
import { requireApiUser, ApiError } from '@/server/authz';
import { deleteMasterRecord, saveMasterRecord } from '@/server/master';

type Ctx = { params: Promise<{ resource: string; id?: string[] }> };

export async function POST(req: Request, { params }: Ctx) {
  return handleApi(async () => {
    const user = await requireApiUser();
    const { resource } = await params;
    return saveMasterRecord(resource, user, await readJson(req));
  });
}

export async function PATCH(req: Request, { params }: Ctx) {
  return handleApi(async () => {
    const user = await requireApiUser();
    const { resource, id } = await params;
    const recordId = id?.[0];
    if (!recordId) throw new ApiError(400, 'Record id is required.');
    return saveMasterRecord(resource, user, { ...(await readJson(req)), id: recordId });
  });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  return handleApi(async () => {
    const user = await requireApiUser();
    const { resource, id } = await params;
    const recordId = id?.[0];
    if (!recordId) throw new ApiError(400, 'Record id is required.');
    await deleteMasterRecord(resource, user, recordId);
    return { ok: true };
  });
}
