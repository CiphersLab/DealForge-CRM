import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { toClient } from '@/lib/ids';
import {
  canViewAllLeads,
  hasPermission,
  type Permission,
} from '@/lib/permissions';
import type { User as CrmUser } from '@/types/crm';
import type { Lead as PrismaLead, Prisma } from '@prisma/client';

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  status: true,
  timezone: true,
  avatar: true,
  targetMonthlyRevenue: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

export type SafeDbUser = Prisma.UserGetPayload<{ select: typeof publicUserSelect }>;

/**
 * Resolves the signed-in user from the session and re-checks the database so
 * deactivated / deleted / role-changed accounts take effect immediately.
 */
export async function getCurrentUser(): Promise<CrmUser | null> {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return null;

  const user = await prisma.user.findUnique({ where: { id }, select: publicUserSelect });
  if (!user || user.status !== 'ACTIVE') return null;
  return toClient<CrmUser>(user);
}

export async function requireApiUser(): Promise<CrmUser> {
  const user = await getCurrentUser();
  if (!user) throw new ApiError(401, 'You must be signed in to perform this action.');
  return user;
}

export async function requirePermission(permission: Permission): Promise<CrmUser> {
  const user = await requireApiUser();
  if (!hasPermission(user.role, permission)) {
    throw new ApiError(403, `Your role does not allow this action (${permission}).`);
  }
  return user;
}

export async function requireAnyPermission(...permissions: Permission[]): Promise<CrmUser> {
  const user = await requireApiUser();
  if (!permissions.some((permission) => hasPermission(user.role, permission))) {
    throw new ApiError(403, 'Your role does not allow this action.');
  }
  return user;
}

export async function requireAdminUser(): Promise<CrmUser> {
  const user = await requireApiUser();
  if (user.role !== 'ADMIN') throw new ApiError(403, 'Administrator access is required.');
  return user;
}

export function isAdmin(user: Pick<CrmUser, 'role'>): boolean {
  return user.role === 'ADMIN';
}

export async function assertLeadAccess(
  user: Pick<CrmUser, 'id' | 'role'>,
  leadId: string
): Promise<PrismaLead> {
  if (!leadId) throw new ApiError(400, 'Lead id is required.');
  const lead = await prisma.lead.findUnique({ where: { id: leadId } });
  if (!lead) throw new ApiError(404, 'Lead not found.');
  if (!canViewAllLeads(user.role) && lead.assignedToId !== user.id) {
    throw new ApiError(403, 'You do not have access to this lead.');
  }
  return lead;
}
