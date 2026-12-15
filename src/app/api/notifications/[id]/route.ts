import { handleApi } from '@/server/http';
import { requireApiUser } from '@/server/authz';
import { prisma } from '@/lib/prisma';

// Mark one of the current user's notifications as read.
export async function PATCH(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleApi(async () => {
    const user = await requireApiUser();
    const { id } = await params;
    await prisma.notification.updateMany({
      where: { id, userId: user.id },
      data: { status: 'READ' },
    });
    return { ok: true };
  });
}
