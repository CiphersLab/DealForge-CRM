import { handleApi } from '@/server/http';
import { requireApiUser } from '@/server/authz';
import { prisma } from '@/lib/prisma';

// Mark all of the current user's notifications as read.
export async function PATCH() {
  return handleApi(async () => {
    const user = await requireApiUser();
    const result = await prisma.notification.updateMany({
      where: { userId: user.id, status: 'UNREAD' },
      data: { status: 'READ' },
    });
    return { ok: true, updated: result.count };
  });
}
