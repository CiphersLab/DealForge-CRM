import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/server/authz';
import { hasPermission, type Permission } from '@/lib/permissions';
import type { User as CrmUser } from '@/types/crm';

export async function requirePageUser(): Promise<CrmUser> {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  return user;
}

/**
 * Server-side page guard. Redirects unauthenticated users to /login and
 * authenticated users without the permission to their dashboard.
 */
export async function requirePagePermission(permission: Permission | Permission[]): Promise<CrmUser> {
  const user = await requirePageUser();
  const required = Array.isArray(permission) ? permission : [permission];
  const allowed = required.some((p) => hasPermission(user.role, p));
  if (!allowed) redirect('/dashboard');
  return user;
}

// Backwards-compatible aliases for existing admin-only pages.
export async function requireAdminPage(): Promise<CrmUser> {
  return requirePagePermission('settings:manage');
}

export async function redirectIfAuthenticated(): Promise<void> {
  const user = await getCurrentUser();
  if (user) redirect('/dashboard');
}
