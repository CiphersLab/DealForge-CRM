import { handleApi } from '@/server/http';
import { requireAdminUser } from '@/server/authz';
import { seedDatabase } from '@/server/seed';

export async function POST() {
  return handleApi(async () => {
    await requireAdminUser();
    const result = await seedDatabase();
    return { ok: true, ...result };
  });
}
