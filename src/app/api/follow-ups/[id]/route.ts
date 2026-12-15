import { handleApi, readJson } from '@/server/http';
import { requireApiUser, ApiError } from '@/server/authz';
import { completeFollowUp, rescheduleFollowUp } from '@/server/activities';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleApi(async () => {
    const user = await requireApiUser();
    const { id } = await params;
    const body = await readJson(req);
    if (body.action === 'complete') {
      return completeFollowUp(user, id, typeof body.notes === 'string' ? body.notes : undefined);
    }
    if (body.action === 'reschedule') {
      return rescheduleFollowUp(user, id, body.date, body.time);
    }
    throw new ApiError(400, 'Unknown follow-up action.');
  });
}
