import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { newId, numberOr, optionalString, stringArray, toClient } from '@/lib/ids';
import { addNotification, recordAudit } from '@/server/audit';
import { ApiError, isAdmin, publicUserSelect } from '@/server/authz';
import { ALL_ROLES, hasPermission } from '@/lib/permissions';
import { sendWelcomeEmail } from '@/server/email';
import { SYSTEM_STAGE_KEYS, isSystemStageKey } from '@/server/stages';
import type { AiProvider, Formality, Role, Tone, UserStatus } from '@prisma/client';
import type {
  AISettings,
  Brand,
  ChannelSource,
  Country,
  Developer,
  LeadStatus,
  ServiceType,
  User as CrmUser,
} from '@/types/crm';

const ROLES: Role[] = ALL_ROLES as Role[];
const USER_STATUSES: UserStatus[] = ['ACTIVE', 'INACTIVE'];
const TONES: Tone[] = ['Professional', 'Polite', 'Direct', 'Formal', 'Friendly'];
const FORMALITIES: Formality[] = ['High', 'Medium', 'Standard'];

export const DEFAULT_SEED_PASSWORD = 'password123';

function normalizeEmail(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

export async function saveUser(user: CrmUser, data: Record<string, unknown>): Promise<CrmUser> {
  const targetId = typeof data.id === 'string' && data.id ? data.id : null;
  const email = normalizeEmail(data.email);
  const now = new Date();

  // Profile self-service: any active user may edit their own contact details.
  // Creating users or editing someone else / role & status requires users:manage.
  if (!hasPermission(user.role, 'users:manage') && (!targetId || targetId !== user.id)) {
    throw new ApiError(403, 'You can only edit your own profile.');
  }

  if (targetId) {
    const existing = await prisma.user.findUnique({ where: { id: targetId } });
    if (!existing) throw new ApiError(404, 'User not found.');
    if (!hasPermission(user.role, 'users:manage') && existing.id !== user.id) {
      throw new ApiError(403, 'You can only edit your own profile.');
    }

    const update: Record<string, unknown> = {};
    if (typeof data.name === 'string' && data.name.trim()) update.name = data.name.trim();
    if (data.email !== undefined) {
      if (!email) throw new ApiError(400, 'Email is required.');
      if (email !== existing.email) {
        const duplicate = await prisma.user.findUnique({ where: { email } });
        if (duplicate) throw new ApiError(409, 'A user with this email already exists.');
        update.email = email;
      }
    }
    if (typeof data.phone === 'string') update.phone = data.phone;
    if (typeof data.timezone === 'string') update.timezone = data.timezone;
    if (data.avatar === null) update.avatar = null;
    else if (typeof data.avatar === 'string') update.avatar = data.avatar;

    if (hasPermission(user.role, 'users:manage')) {
      const nextRole = ROLES.includes(data.role as Role) ? (data.role as Role) : undefined;
      const nextStatus = USER_STATUSES.includes(data.status as UserStatus)
        ? (data.status as UserStatus)
        : undefined;

      const losingAdmin =
        existing.role === 'ADMIN' && ((nextRole && nextRole !== 'ADMIN') || nextStatus === 'INACTIVE');
      if (losingAdmin) {
        const otherAdmins = await prisma.user.count({
          where: { role: 'ADMIN', status: 'ACTIVE', id: { not: existing.id } },
        });
        if (otherAdmins === 0) {
          throw new ApiError(400, 'At least one active administrator must remain.');
        }
      }
      if (nextRole) update.role = nextRole;
      if (nextStatus) update.status = nextStatus;
      if (data.targetMonthlyRevenue !== undefined) {
        update.targetMonthlyRevenue =
          data.targetMonthlyRevenue === null ? null : numberOr(data.targetMonthlyRevenue, 0);
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.user.update({
        where: { id: targetId },
        data: update,
        select: publicUserSelect,
      });
      await recordAudit(tx, user, 'UPDATE_USER', 'USER', targetId);
      if (typeof update.role === 'string' && update.role !== existing.role) {
        await addNotification(
          tx,
          targetId,
          'USER_ROLE_CHANGED',
          'Your role was updated',
          `Your DealForge CRM role is now ${update.role}.`,
          undefined,
          { entityType: 'USER', entityId: targetId, actionUrl: '/profile' }
        );
      }
      return result;
    });

    return toClient<CrmUser>(updated);
  }

  // Creating a user requires users:manage and issues the shared default password.
  if (!hasPermission(user.role, 'users:manage')) {
    throw new ApiError(403, 'Only administrators can create users.');
  }
  if (!email) throw new ApiError(400, 'Email is required.');
  const duplicate = await prisma.user.findUnique({ where: { email } });
  if (duplicate) throw new ApiError(409, 'A user with this email already exists.');

  const passwordRaw = typeof data.password === 'string' && data.password.length >= 6 ? data.password : DEFAULT_SEED_PASSWORD;
  const passwordHash = await bcrypt.hash(passwordRaw, 10);

  const created = await prisma.$transaction(async (tx) => {
    const newUser = await tx.user.create({
      data: {
        id: newId('user'),
        name: typeof data.name === 'string' && data.name ? data.name : 'New Team Member',
        email,
        passwordHash,
        phone: typeof data.phone === 'string' ? data.phone : '+1 555-0100',
        role: ROLES.includes(data.role as Role) ? (data.role as Role) : 'SALES',
        status: 'ACTIVE',
        timezone: typeof data.timezone === 'string' ? data.timezone : 'America/New_York (EST)',
        avatar:
          optionalString(data.avatar) ||
          'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
        targetMonthlyRevenue:
          data.targetMonthlyRevenue === undefined ? undefined : numberOr(data.targetMonthlyRevenue, 0),
        createdAt: now,
        updatedAt: now,
      },
      select: publicUserSelect,
    });
    await recordAudit(tx, user, 'CREATE_USER', 'USER', newUser.id, '', newUser.name);
    return newUser;
  });

  // Welcome email (non-blocking; delivery is logged in EmailLog).
  void sendWelcomeEmail({ to: created.email, name: created.name, password: passwordRaw }).catch((err) =>
    console.error('[email] welcome email failed:', err)
  );

  return toClient<CrmUser>(created);
}

export async function updateUserStatus(
  user: CrmUser,
  userId: string,
  status: unknown
): Promise<CrmUser> {
  if (!hasPermission(user.role, 'users:manage')) {
    throw new ApiError(403, 'Only administrators can change user status.');
  }
  if (!USER_STATUSES.includes(status as UserStatus)) throw new ApiError(400, 'Invalid status.');
  if (userId === user.id && status === 'INACTIVE') {
    throw new ApiError(400, 'You cannot deactivate your own account.');
  }
  const existing = await prisma.user.findUnique({ where: { id: userId } });
  if (!existing) throw new ApiError(404, 'User not found.');
  if (existing.role === 'ADMIN' && status === 'INACTIVE') {
    const otherAdmins = await prisma.user.count({
      where: { role: 'ADMIN', status: 'ACTIVE', id: { not: existing.id } },
    });
    if (otherAdmins === 0) throw new ApiError(400, 'At least one active administrator must remain.');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.user.update({
      where: { id: userId },
      data: { status: status as UserStatus },
      select: publicUserSelect,
    });
    await recordAudit(tx, user, 'USER_STATUS_UPDATE', 'USER', userId, existing.status, status as string);
    return result;
  });

  return toClient<CrmUser>(updated);
}

// ---------------------------------------------------------------------------
// Master data
// ---------------------------------------------------------------------------

function deriveCode(value: unknown, fallback: string): string {
  return (typeof value === 'string' && value ? value : fallback).toUpperCase().replace(/\s+/g, '_');
}

export async function saveService(
  user: CrmUser,
  data: Record<string, unknown>
): Promise<ServiceType> {
  if (!hasPermission(user.role, 'settings:manage')) throw new ApiError(403, 'Only administrators can manage services.');
  const id = typeof data.id === 'string' && data.id ? data.id : null;

  if (id) {
    const existing = await prisma.serviceType.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, 'Service not found.');
    const update: Record<string, unknown> = {};
    if (typeof data.name === 'string') update.name = data.name;
    if (typeof data.code === 'string') update.code = data.code;
    if (typeof data.description === 'string') update.description = data.description;
    if (data.basePrice !== undefined) {
      if (data.basePrice === null || data.basePrice === '') {
        update.basePrice = null;
      } else {
        const parsed = typeof data.basePrice === 'number' ? data.basePrice : Number(data.basePrice);
        update.basePrice = Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
      }
    }
    if (data.active !== undefined) update.active = Boolean(data.active);
    if (typeof update.code === 'string' && update.code !== existing.code) {
      const dup = await prisma.serviceType.findUnique({ where: { code: update.code } });
      if (dup) throw new ApiError(409, 'A service with this code already exists.');
    }
    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.serviceType.update({ where: { id }, data: update });
      await recordAudit(tx, user, 'UPDATE_SERVICE', 'SETTING', id);
      return result;
    });
    return toClient<ServiceType>(updated);
  }

  const created = await prisma.$transaction(async (tx) => {
    const result = await tx.serviceType.create({
      data: {
        id: newId('srv'),
        name: typeof data.name === 'string' && data.name ? data.name : 'New Service',
        code: deriveCode(data.code ?? data.name, 'SERVICE'),
        description: typeof data.description === 'string' ? data.description : '',
        basePrice:
          data.basePrice === undefined || data.basePrice === null || data.basePrice === ''
            ? null
            : Math.max(0, numberOr(data.basePrice, 0)),
        active: true,
      },
    });
    await recordAudit(tx, user, 'CREATE_SERVICE', 'SETTING', result.id, '', result.name);
    return result;
  });
  return toClient<ServiceType>(created);
}

// ---------------------------------------------------------------------------
// Unified channel/source catalog
// ---------------------------------------------------------------------------

async function validateBrandId(brandId: unknown): Promise<string | null | undefined> {
  if (brandId === undefined) return undefined;
  if (brandId === null || brandId === '') return null;
  if (typeof brandId !== 'string') throw new ApiError(400, 'Invalid brand.');
  const brand = await prisma.brand.findUnique({ where: { id: brandId } });
  if (!brand) throw new ApiError(400, 'Unknown brand.');
  return brand.id;
}

export async function saveChannelSource(
  user: CrmUser,
  data: Record<string, unknown>
): Promise<ChannelSource> {
  if (!hasPermission(user.role, 'settings:manage')) {
    throw new ApiError(403, 'Only administrators can manage channels & sources.');
  }
  const id = typeof data.id === 'string' && data.id ? data.id : null;
  const brandId = await validateBrandId(data.brandId);

  if (id) {
    const existing = await prisma.channelSource.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, 'Channel/source not found.');
    const update: Record<string, unknown> = {};
    if (typeof data.name === 'string') update.name = data.name;
    if (typeof data.code === 'string') update.code = deriveCode(data.code, existing.code);
    if (typeof data.icon === 'string') update.icon = data.icon;
    if (typeof data.color === 'string') update.color = data.color;
    if (data.active !== undefined) update.active = Boolean(data.active);
    if (data.order !== undefined) update.order = Math.round(numberOr(data.order, existing.order));
    if (data.canBeChannel !== undefined) update.canBeChannel = Boolean(data.canBeChannel);
    if (brandId !== undefined) update.brandId = brandId;
    if (typeof update.code === 'string' && update.code !== existing.code) {
      const dup = await prisma.channelSource.findUnique({ where: { code: update.code } });
      if (dup) throw new ApiError(409, 'A channel/source with this code already exists.');
    }
    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.channelSource.update({ where: { id }, data: update });
      await recordAudit(tx, user, 'UPDATE_CHANNEL_SOURCE', 'SETTING', id);
      return result;
    });
    return toClient<ChannelSource>(updated);
  }

  const code = deriveCode(data.code ?? data.name, 'CHANNEL');
  const dup = await prisma.channelSource.findUnique({ where: { code } });
  if (dup) throw new ApiError(409, 'A channel/source with this code already exists.');
  const count = await prisma.channelSource.count();

  const created = await prisma.$transaction(async (tx) => {
    const result = await tx.channelSource.create({
      data: {
        id: newId('src'),
        name: typeof data.name === 'string' && data.name ? data.name : 'New Channel / Source',
        code,
        icon: typeof data.icon === 'string' && data.icon ? data.icon : 'Globe',
        color: typeof data.color === 'string' && data.color ? data.color : 'bg-indigo-500',
        active: true,
        order: Math.round(numberOr(data.order, count + 1)),
        canBeChannel: Boolean(data.canBeChannel),
        brandId: brandId ?? undefined,
      },
    });
    await recordAudit(tx, user, 'CREATE_CHANNEL_SOURCE', 'SETTING', result.id, '', result.name);
    return result;
  });
  return toClient<ChannelSource>(created);
}

export async function deleteChannelSource(user: CrmUser, id: string): Promise<void> {
  if (!hasPermission(user.role, 'settings:manage')) {
    throw new ApiError(403, 'Only administrators can manage channels & sources.');
  }
  const existing = await prisma.channelSource.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'Channel/source not found.');
  const [leads, clients, conversations, messages, followUps] = await Promise.all([
    prisma.lead.count({ where: { sourceId: id } }),
    prisma.client.count({ where: { sourceId: id } }),
    prisma.conversation.count({ where: { channelId: id } }),
    prisma.message.count({ where: { channelId: id } }),
    prisma.followUp.count({ where: { channelId: id } }),
  ]);
  const used = leads + clients + conversations + messages + followUps;
  if (used > 0) {
    throw new ApiError(400, `This channel/source is in use (${used} record(s)). Deactivate it instead.`);
  }
  await prisma.$transaction(async (tx) => {
    await tx.channelSource.delete({ where: { id } });
    await recordAudit(tx, user, 'DELETE_CHANNEL_SOURCE', 'SETTING', id, existing.name);
  });
}

// ---------------------------------------------------------------------------
// Brands (multiple business entities)
// ---------------------------------------------------------------------------

export async function saveBrand(user: CrmUser, data: Record<string, unknown>): Promise<Brand> {
  if (!hasPermission(user.role, 'settings:manage')) {
    throw new ApiError(403, 'Only administrators can manage brands.');
  }
  const id = typeof data.id === 'string' && data.id ? data.id : null;
  const textFields = [
    'name',
    'companyName',
    'companyAddress',
    'companyEmail',
    'companyPhone',
    'taxId',
    'bankDetails',
    'footerNote',
    'currency',
  ] as const;

  if (id) {
    const existing = await prisma.brand.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, 'Brand not found.');
    const update: Record<string, unknown> = {};
    for (const key of textFields) {
      if (typeof data[key] === 'string') update[key] = data[key];
    }
    if (typeof data.code === 'string' && data.code.trim()) update.code = deriveCode(data.code, existing.code);
    if (data.logoUrl === null) update.logoUrl = null;
    else if (typeof data.logoUrl === 'string') update.logoUrl = data.logoUrl;
    if (typeof data.color === 'string' && data.color) update.color = data.color;
    if (data.order !== undefined) update.order = Math.round(numberOr(data.order, existing.order));
    if (data.logoUrl === undefined) delete update.logoUrl;
    if (typeof data.invoicePrefix === 'string' && data.invoicePrefix.trim()) {
      update.invoicePrefix = data.invoicePrefix.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '') || existing.invoicePrefix;
    }
    if (data.active !== undefined) {
      const nextActive = Boolean(data.active);
      if (!nextActive && existing.isDefault) throw new ApiError(400, 'The default brand cannot be deactivated.');
      update.active = nextActive;
    }
    if (data.isDefault !== undefined) {
      const nextDefault = Boolean(data.isDefault);
      if (!nextDefault && existing.isDefault) {
        throw new ApiError(400, 'Set another brand as the default instead of unsetting this one.');
      }
      if (nextDefault) update.isDefault = true;
    }
    if (typeof update.code === 'string' && update.code !== existing.code) {
      const dup = await prisma.brand.findUnique({ where: { code: update.code } });
      if (dup) throw new ApiError(409, 'A brand with this code already exists.');
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (update.isDefault === true && !existing.isDefault) {
        await tx.brand.updateMany({ where: { id: { not: id } }, data: { isDefault: false } });
      }
      const result = await tx.brand.update({ where: { id }, data: update });
      await recordAudit(tx, user, 'UPDATE_BRAND', 'SETTING', id);
      return result;
    });
    return toClient<Brand>(updated);
  }

  const name = typeof data.name === 'string' && data.name.trim() ? data.name.trim() : 'New Brand';
  const code = deriveCode(data.code ?? data.name, 'BRAND');
  const dup = await prisma.brand.findUnique({ where: { code } });
  if (dup) throw new ApiError(409, 'A brand with this code already exists.');
  const count = await prisma.brand.count();
  const hasDefault = await prisma.brand.count({ where: { isDefault: true } });
  const makeDefault = data.isDefault === undefined ? hasDefault === 0 : Boolean(data.isDefault);

  const created = await prisma.$transaction(async (tx) => {
    if (makeDefault) {
      await tx.brand.updateMany({ where: { id: { not: '__none__' } }, data: { isDefault: false } });
    }
    const result = await tx.brand.create({
      data: {
        id: newId('brand'),
        name,
        code,
        logoUrl: optionalString(data.logoUrl) || undefined,
        color: typeof data.color === 'string' && data.color ? data.color : 'bg-indigo-600',
        active: true,
        isDefault: makeDefault,
        order: Math.round(numberOr(data.order, count + 1)),
        companyName: typeof data.companyName === 'string' ? data.companyName : '',
        companyAddress: typeof data.companyAddress === 'string' ? data.companyAddress : '',
        companyEmail: typeof data.companyEmail === 'string' ? data.companyEmail : '',
        companyPhone: typeof data.companyPhone === 'string' ? data.companyPhone : '',
        taxId: typeof data.taxId === 'string' ? data.taxId : '',
        bankDetails: typeof data.bankDetails === 'string' ? data.bankDetails : '',
        invoicePrefix:
          typeof data.invoicePrefix === 'string' && data.invoicePrefix.trim()
            ? data.invoicePrefix.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '')
            : code.slice(0, 6),
        footerNote: typeof data.footerNote === 'string' ? data.footerNote : '',
        currency: typeof data.currency === 'string' ? data.currency.toUpperCase() : '',
      },
    });
    await recordAudit(tx, user, 'CREATE_BRAND', 'SETTING', result.id, '', result.name);
    return result;
  });
  return toClient<Brand>(created);
}

export async function deleteBrand(user: CrmUser, id: string): Promise<void> {
  if (!hasPermission(user.role, 'settings:manage')) {
    throw new ApiError(403, 'Only administrators can manage brands.');
  }
  const existing = await prisma.brand.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'Brand not found.');

  // Choose a replacement brand: the current default for a non-default brand,
  // otherwise the next active brand (then any remaining brand). If no other
  // brand exists, records are simply unassigned from their brand.
  const otherBrands = await prisma.brand.findMany({
    where: { id: { not: id } },
    orderBy: { order: 'asc' },
  });
  const activeOthers = otherBrands.filter((b) => b.active);
  const currentDefault = otherBrands.find((b) => b.isDefault);
  const replacement = existing.isDefault
    ? activeOthers[0] || otherBrands[0] || null
    : currentDefault || activeOthers[0] || otherBrands[0] || null;
  const replacementId = replacement?.id ?? null;

  await prisma.$transaction(async (tx) => {
    if (replacement) {
      const stillHasDefault = await tx.brand.count({ where: { isDefault: true, id: { not: id } } });
      if (existing.isDefault || stillHasDefault === 0) {
        await tx.brand.update({
          where: { id: replacement.id },
          data: { isDefault: true, active: true },
        });
      }
    }

    // Move every reference to the replacement brand before deleting, so no
    // leads, clients, proposals, plans, invoices or channel links are orphaned.
    await tx.lead.updateMany({ where: { brandId: id }, data: { brandId: replacementId } });
    await tx.client.updateMany({ where: { brandId: id }, data: { brandId: replacementId } });
    await tx.proposal.updateMany({ where: { brandId: id }, data: { brandId: replacementId } });
    await tx.billingPlan.updateMany({ where: { brandId: id }, data: { brandId: replacementId } });
    await tx.invoice.updateMany({ where: { brandId: id }, data: { brandId: replacementId } });
    await tx.channelSource.updateMany({ where: { brandId: id }, data: { brandId: replacementId } });

    await tx.brand.delete({ where: { id } });
    await recordAudit(
      tx,
      user,
      'DELETE_BRAND',
      'SETTING',
      id,
      existing.name,
      replacement ? `Reassigned to ${replacement.name}` : 'Unassigned from all records'
    );
  });
}

// ---------------------------------------------------------------------------
// Developers (directory only; one developer can own many clients)
// ---------------------------------------------------------------------------

export async function saveDeveloper(user: CrmUser, data: Record<string, unknown>): Promise<Developer> {
  if (!hasPermission(user.role, 'settings:manage')) {
    throw new ApiError(403, 'Only administrators can manage developers.');
  }
  const id = typeof data.id === 'string' && data.id ? data.id : null;
  const email = normalizeEmail(data.email);

  if (id) {
    const existing = await prisma.developer.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, 'Developer not found.');
    const update: Record<string, unknown> = {};
    if (typeof data.name === 'string' && data.name.trim()) update.name = data.name.trim();
    if (data.email !== undefined) {
      if (!email) throw new ApiError(400, 'Email is required.');
      if (email !== existing.email) {
        const dup = await prisma.developer.findUnique({ where: { email } });
        if (dup) throw new ApiError(409, 'A developer with this email already exists.');
        update.email = email;
      }
    }
    if (typeof data.phone === 'string') update.phone = data.phone;
    if (data.avatarUrl === null) update.avatarUrl = null;
    else if (typeof data.avatarUrl === 'string') update.avatarUrl = data.avatarUrl || undefined;
    if (typeof data.color === 'string' && data.color) update.color = data.color;
    if (data.skills !== undefined) update.skills = stringArray(data.skills);
    if (data.active !== undefined) update.active = Boolean(data.active);
    if (data.order !== undefined) update.order = Math.round(numberOr(data.order, existing.order));

    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.developer.update({ where: { id }, data: update });
      await recordAudit(tx, user, 'UPDATE_DEVELOPER', 'SETTING', id);
      return result;
    });
    return toClient<Developer>(updated);
  }

  if (!email) throw new ApiError(400, 'Email is required.');
  const dup = await prisma.developer.findUnique({ where: { email } });
  if (dup) throw new ApiError(409, 'A developer with this email already exists.');
  const count = await prisma.developer.count();
  const created = await prisma.$transaction(async (tx) => {
    const result = await tx.developer.create({
      data: {
        id: newId('dev'),
        name: typeof data.name === 'string' && data.name.trim() ? data.name.trim() : 'New Developer',
        email,
        phone: typeof data.phone === 'string' ? data.phone : '',
        avatarUrl: optionalString(data.avatarUrl) || undefined,
        color: typeof data.color === 'string' && data.color ? data.color : 'bg-emerald-600',
        skills: stringArray(data.skills),
        active: true,
        order: Math.round(numberOr(data.order, count + 1)),
      },
    });
    await recordAudit(tx, user, 'CREATE_DEVELOPER', 'SETTING', result.id, '', result.name);
    return result;
  });
  return toClient<Developer>(created);
}

export async function deleteDeveloper(user: CrmUser, id: string): Promise<void> {
  if (!hasPermission(user.role, 'settings:manage')) {
    throw new ApiError(403, 'Only administrators can manage developers.');
  }
  const existing = await prisma.developer.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'Developer not found.');
  const clients = await prisma.client.count({ where: { developerId: id } });
  if (clients > 0) {
    throw new ApiError(400, `This developer is assigned to ${clients} client(s). Reassign those clients first or deactivate the developer.`);
  }
  await prisma.$transaction(async (tx) => {
    await tx.developer.delete({ where: { id } });
    await recordAudit(tx, user, 'DELETE_DEVELOPER', 'SETTING', id, existing.name);
  });
}

// ---------------------------------------------------------------------------
// Dynamic lead stages (with protected automation roles)
// ---------------------------------------------------------------------------

export async function saveLeadStatus(
  user: CrmUser,
  data: Record<string, unknown>
): Promise<LeadStatus> {
  if (!hasPermission(user.role, 'settings:manage')) {
    throw new ApiError(403, 'Only administrators can manage lead stages.');
  }
  const id = typeof data.id === 'string' && data.id ? data.id : null;

  let requestedKey: string | null | undefined;
  if (data.systemKey !== undefined) {
    if (data.systemKey === null || data.systemKey === '') requestedKey = null;
    else if (isSystemStageKey(data.systemKey)) requestedKey = data.systemKey;
    else throw new ApiError(400, 'Unknown automation role.');
  }

  if (id) {
    const existing = await prisma.leadStatus.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, 'Stage not found.');
    const leadsUsing = await prisma.lead.count({ where: { statusId: id } });
    const update: Record<string, unknown> = {};
    if (typeof data.name === 'string' && data.name.trim()) update.name = data.name.trim();
    if (typeof data.description === 'string') update.description = data.description;
    if (typeof data.code === 'string' && data.code.trim()) update.code = deriveCode(data.code, existing.code);
    if (typeof data.color === 'string' && data.color) update.color = data.color;
    if (data.stageOrder !== undefined) update.stageOrder = Math.round(numberOr(data.stageOrder, existing.stageOrder));
    if (data.showInKanban !== undefined) update.showInKanban = Boolean(data.showInKanban);

    const isWon = data.isWon !== undefined ? Boolean(data.isWon) : existing.isWon;
    const isLost = data.isLost !== undefined ? Boolean(data.isLost) : existing.isLost;
    if (data.isWon !== undefined || data.isLost !== undefined || data.isClosed !== undefined) {
      update.isWon = isWon;
      update.isLost = isLost;
      update.isClosed = Boolean(data.isClosed) || isWon || isLost;
    }

    if (typeof update.code === 'string' && update.code !== existing.code) {
      const dup = await prisma.leadStatus.findUnique({ where: { code: update.code } });
      if (dup) throw new ApiError(409, 'A stage with this code already exists.');
    }

    // Default stage protection / transfer
    if (data.isDefault !== undefined) {
      const nextDefault = Boolean(data.isDefault);
      if (nextDefault && !existing.isDefault) update.isDefault = true;
      if (!nextDefault && existing.isDefault) {
        throw new ApiError(400, 'Set another stage as the default instead of unsetting this one.');
      }
    }

    // Automation role protection / transfer
    let clearPreviousHolderId: string | null = null;
    if (requestedKey !== undefined) {
      if (requestedKey === null && existing.systemKey) {
        throw new ApiError(400, 'Reassign this automation role to another stage instead of clearing it.');
      }
      if (requestedKey && requestedKey !== existing.systemKey) {
        const holder = await prisma.leadStatus.findFirst({ where: { systemKey: requestedKey, id: { not: id } } });
        if (holder) clearPreviousHolderId = holder.id;
        update.systemKey = requestedKey;
      }
    }

    // Active protection: stages in use or holding an automation/default role cannot be disabled.
    if (data.active !== undefined && existing.active && !Boolean(data.active)) {
      const nextKey = requestedKey !== undefined ? requestedKey : existing.systemKey;
      if (nextKey) throw new ApiError(400, 'Reassign the automation role before deactivating this stage.');
      if (existing.isDefault) throw new ApiError(400, 'Set another default stage before deactivating this one.');
      if (leadsUsing > 0) {
        throw new ApiError(400, `This stage is in use by ${leadsUsing} lead(s). Move those leads before deactivating it.`);
      }
      update.active = false;
    } else if (data.active !== undefined) {
      update.active = Boolean(data.active);
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (update.isDefault === true) {
        await tx.leadStatus.updateMany({ where: { id: { not: id } }, data: { isDefault: false } });
      }
      if (clearPreviousHolderId) {
        await tx.leadStatus.update({ where: { id: clearPreviousHolderId }, data: { systemKey: null } });
      }
      const result = await tx.leadStatus.update({ where: { id }, data: update });
      await recordAudit(tx, user, 'UPDATE_LEAD_STATUS', 'STATUS', id);
      return result;
    });
    return toClient<LeadStatus>(updated);
  }

  const count = await prisma.leadStatus.count();
  const code = deriveCode(data.code ?? data.name, 'STAGE');
  const dupCode = await prisma.leadStatus.findUnique({ where: { code } });
  if (dupCode) throw new ApiError(409, 'A stage with this code already exists.');
  const makeDefault = Boolean(data.isDefault);
  const isWon = Boolean(data.isWon);
  const isLost = Boolean(data.isLost);
  if (requestedKey) {
    const holder = await prisma.leadStatus.findFirst({ where: { systemKey: requestedKey } });
    if (holder) throw new ApiError(409, 'That automation role is already assigned to another stage. Edit that stage to transfer it.');
  }

  const created = await prisma.$transaction(async (tx) => {
    if (makeDefault) {
      await tx.leadStatus.updateMany({ where: { id: { not: '__none__' } }, data: { isDefault: false } });
    }
    const result = await tx.leadStatus.create({
      data: {
        id: newId('stat'),
        name: typeof data.name === 'string' && data.name.trim() ? data.name.trim() : 'NEW STAGE',
        code,
        description: typeof data.description === 'string' ? data.description : '',
        color:
          typeof data.color === 'string' && data.color
            ? data.color
            : 'bg-slate-500/10 text-slate-600 border-slate-200',
        stageOrder: Math.round(numberOr(data.stageOrder, count + 1)),
        isClosed: Boolean(data.isClosed) || isWon || isLost,
        isWon,
        isLost,
        active: true,
        isDefault: makeDefault,
        showInKanban: data.showInKanban === undefined ? true : Boolean(data.showInKanban),
        systemKey: requestedKey || null,
      },
    });
    await recordAudit(tx, user, 'CREATE_LEAD_STATUS', 'STATUS', result.id, '', result.name);
    return result;
  });
  return toClient<LeadStatus>(created);
}

export async function deleteLeadStatus(user: CrmUser, id: string): Promise<void> {
  if (!hasPermission(user.role, 'settings:manage')) {
    throw new ApiError(403, 'Only administrators can manage lead stages.');
  }
  const existing = await prisma.leadStatus.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'Stage not found.');
  if (existing.systemKey) {
    throw new ApiError(400, 'This stage holds an automation role. Reassign the role to another stage first.');
  }
  if (existing.isDefault) throw new ApiError(400, 'The default stage cannot be deleted.');
  const used = await prisma.lead.count({ where: { statusId: id } });
  if (used > 0) {
    throw new ApiError(400, `This stage is in use by ${used} lead(s). Move those leads before deleting it.`);
  }
  await prisma.$transaction(async (tx) => {
    await tx.leadStatus.delete({ where: { id } });
    await recordAudit(tx, user, 'DELETE_LEAD_STATUS', 'STATUS', id, existing.name);
  });
}

export async function saveCountry(
  user: CrmUser,
  data: Record<string, unknown>
): Promise<Country> {
  if (!hasPermission(user.role, 'settings:manage')) throw new ApiError(403, 'Only administrators can manage countries.');
  const id = typeof data.id === 'string' && data.id ? data.id : null;

  if (id) {
    const existing = await prisma.country.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, 'Country not found.');
    const update: Record<string, unknown> = {};
    if (typeof data.name === 'string') update.name = data.name;
    if (typeof data.code === 'string') update.code = data.code.toUpperCase();
    if (typeof data.flag === 'string') update.flag = data.flag;
    if (typeof data.preferredLanguage === 'string') update.preferredLanguage = data.preferredLanguage;
    if (TONES.includes(data.tone as Tone)) update.tone = data.tone;
    if (FORMALITIES.includes(data.formality as Formality)) update.formality = data.formality;
    if (typeof data.communicationGuidelines === 'string') {
      update.communicationGuidelines = data.communicationGuidelines;
    }
    if (typeof update.code === 'string' && update.code !== existing.code) {
      const dup = await prisma.country.findUnique({ where: { code: update.code } });
      if (dup) throw new ApiError(409, 'A country with this code already exists.');
    }
    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.country.update({ where: { id }, data: update });
      await recordAudit(tx, user, 'UPDATE_COUNTRY', 'SETTING', id);
      return result;
    });
    return toClient<Country>(updated);
  }

  const code = typeof data.code === 'string' && data.code ? data.code.toUpperCase() : 'XX';
  const dup = await prisma.country.findUnique({ where: { code } });
  if (dup) throw new ApiError(409, 'A country with this code already exists.');

  const created = await prisma.$transaction(async (tx) => {
    const result = await tx.country.create({
      data: {
        id: newId('country'),
        name: typeof data.name === 'string' && data.name ? data.name : 'New Country',
        code,
        flag: typeof data.flag === 'string' && data.flag ? data.flag : '🌐',
        preferredLanguage:
          typeof data.preferredLanguage === 'string' && data.preferredLanguage
            ? data.preferredLanguage
            : 'English',
        tone: TONES.includes(data.tone as Tone) ? (data.tone as Tone) : 'Professional',
        formality: FORMALITIES.includes(data.formality as Formality) ? (data.formality as Formality) : 'Medium',
        communicationGuidelines:
          typeof data.communicationGuidelines === 'string' && data.communicationGuidelines
            ? data.communicationGuidelines
            : 'Standard business tone.',
      },
    });
    await recordAudit(tx, user, 'CREATE_COUNTRY', 'SETTING', result.id, '', result.name);
    return result;
  });
  return toClient<Country>(created);
}

// ---------------------------------------------------------------------------
// AI settings (singleton document)
// ---------------------------------------------------------------------------

export async function updateAISettings(
  user: CrmUser,
  settings: Record<string, unknown>
): Promise<AISettings> {
  if (!hasPermission(user.role, 'settings:manage')) throw new ApiError(403, 'Only administrators can change AI settings.');
  const existing = await prisma.aiSettings.findUnique({ where: { id: 'default' } });

  const data: Record<string, unknown> = {};
  if (settings.provider === 'gemini' || settings.provider === 'custom') {
    data.provider = settings.provider as AiProvider;
  }
  if (typeof settings.model === 'string' && settings.model.trim()) data.model = settings.model.trim();
  if (settings.temperature !== undefined) {
    data.temperature = Math.min(2, Math.max(0, numberOr(settings.temperature, existing?.temperature ?? 0.7)));
  }
  if (settings.maxTokens !== undefined) {
    data.maxTokens = Math.min(8192, Math.max(256, Math.round(numberOr(settings.maxTokens, existing?.maxTokens ?? 2048))));
  }
  for (const flag of [
    'enableReplies',
    'enableSummaries',
    'enableTranscription',
    'enableProposals',
    'enableFollowUps',
  ] as const) {
    if (settings[flag] !== undefined) data[flag] = Boolean(settings[flag]);
  }
  // Never persist a client-supplied hasApiKey flag; it is derived from env at read time.

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.aiSettings.upsert({
      where: { id: 'default' },
      create: {
        id: 'default',
        provider: 'gemini',
        model: process.env.GEMINI_MODEL || 'gemini-3.8-flash',
        temperature: 0.7,
        maxTokens: 2048,
        enableReplies: true,
        enableSummaries: true,
        enableTranscription: true,
        enableProposals: true,
        enableFollowUps: true,
        ...data,
      },
      update: data,
    });
    await recordAudit(tx, user, 'UPDATE_AI_SETTINGS', 'SETTING', 'ai_settings');
    return result;
  });

  return toClient<AISettings>({
    ...updated,
    hasApiKey: Boolean(process.env.GEMINI_API_KEY),
  });
}
