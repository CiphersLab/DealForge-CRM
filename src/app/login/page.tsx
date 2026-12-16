import { prisma } from '@/lib/prisma';
import { redirectIfAuthenticated } from '@/server/page-auth';
import { LoginPage, type DemoPersona } from '@/components/auth/LoginPage';

export const dynamic = 'force-dynamic';

export default async function LoginRoutePage() {
  await redirectIfAuthenticated();

  const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE !== 'false';

  let demoUsers: DemoPersona[] = [];
  if (demoMode) {
    try {
      demoUsers = await prisma.user.findMany({
        where: { status: 'ACTIVE' },
        orderBy: { createdAt: 'asc' },
        take: 3,
        select: { id: true, name: true, email: true, role: true, avatar: true },
      });
    } catch (error) {
      console.error('[login] Unable to load demo personas:', error);
    }
  }

  return (
    <LoginPage
      demoUsers={demoUsers}
      demoMode={demoMode}
      defaultEmail={demoMode ? demoUsers[0]?.email || 'sarah.j@dealforgecrm.io' : ''}
      defaultPassword={demoMode ? 'password123' : ''}
    />
  );
}
