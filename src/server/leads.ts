import { prisma } from '@/lib/prisma';
import { newId, numberOr, toClient, toDate } from '@/lib/ids';
import { addActivity, addNotification, nextSequence, recordAudit } from '@/server/audit';
import { ApiError, assertLeadAccess } from '@/server/authz';
import { canViewAllLeads, hasPermission } from '@/lib/permissions';
import { getDefaultStage, getStageByKey } from '@/server/stages';
import type { LeadPriority } from '@prisma/client';
import type { Client, Lead, User as CrmUser } from '@/types/crm';

const PRIORITIES: LeadPriority[] = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

function cleanPriority(value: unknown): LeadPriority {
  return PRIORITIES.includes(value as LeadPriority) ? (value as LeadPriority) : 'MEDIUM';
}

function cleanText(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

export async function createLead(
  user: CrmUser,
  leadData: Record<string, unknown>,
  clientData: Record<string, unknown>
): Promise<Lead> {
  if (!hasPermission(user.role, 'leads:create')) throw new ApiError(403, 'Your role cannot create leads.');
  const requestedAssignee =
    hasPermission(user.role, 'leads:assign') && typeof leadData.assignedToId === 'string' && leadData.assignedToId
      ? leadData.assignedToId
      : user.id;

  const requestedSourceId = cleanText(leadData.sourceId) || cleanText(clientData.sourceId);
  const requestedBrandId = cleanText(leadData.brandId) || cleanText(clientData.brandId);
  const requestedDeveloperId = cleanText(clientData.developerId);
  const requestedStatusId = cleanText(leadData.statusId);

  const [assignee, country, service, status, developer] = await Promise.all([
    prisma.user.findUnique({ where: { id: requestedAssignee } }),
    prisma.country.findUnique({ where: { id: cleanText(clientData.countryId) || 'country-usa' } }),
    prisma.serviceType.findUnique({ where: { id: cleanText(leadData.serviceId) || 'srv-webapp' } }),
    requestedStatusId ? prisma.leadStatus.findUnique({ where: { id: requestedStatusId } }) : Promise.resolve(null),
    requestedDeveloperId ? prisma.developer.findUnique({ where: { id: requestedDeveloperId } }) : Promise.resolve(null),
  ]);

  const [source, brand, defaultSourceChannel, defaultBrand, defaultStage, fallbackCountry, fallbackService] =
    await Promise.all([
      requestedSourceId ? prisma.channelSource.findUnique({ where: { id: requestedSourceId } }) : Promise.resolve(null),
      requestedBrandId ? prisma.brand.findUnique({ where: { id: requestedBrandId } }) : Promise.resolve(null),
      prisma.channelSource.findFirst({ where: { active: true, canBeChannel: true }, orderBy: { order: 'asc' } }),
      prisma.brand.findFirst({ where: { active: true, isDefault: true } }),
      getDefaultStage(prisma),
      country ? Promise.resolve(null) : prisma.country.findFirst(),
      service ? Promise.resolve(null) : prisma.serviceType.findFirst(),
    ]);
  const [fallbackBrand, fallbackSource] = await Promise.all([
    brand ? Promise.resolve(null) : prisma.brand.findFirst({ where: { active: true }, orderBy: { order: 'asc' } }),
    requestedSourceId
      ? Promise.resolve(null)
      : prisma.channelSource.findFirst({ where: { active: true }, orderBy: { order: 'asc' } }),
  ]);

  if (!assignee || assignee.status !== 'ACTIVE') throw new ApiError(400, 'Assigned salesperson is invalid.');
  if (requestedDeveloperId && (!developer || !developer.active)) {
    throw new ApiError(400, 'Assigned developer is invalid.');
  }
  if (requestedSourceId && !source) throw new ApiError(400, 'Unknown source / channel.');
  if (requestedBrandId && !brand) throw new ApiError(400, 'Unknown brand.');

  const countryRef = country ?? fallbackCountry;
  const serviceRef = service ?? fallbackService;
  const statusRef = status && status.active ? status : defaultStage;
  const sourceRef = source ?? fallbackSource ?? defaultSourceChannel;
  const brandRef = brand ?? defaultBrand ?? fallbackBrand;
  if (!countryRef || !serviceRef || !sourceRef || !statusRef) {
    throw new ApiError(400, 'Master data is not seeded yet. Run the database seed first.');
  }
  const channelRef = defaultSourceChannel ?? sourceRef;

  const now = new Date();
  const clientId = newId('client');
  const leadId = newId('lead');
  const phone = cleanText(clientData.phone, '+1 555-0000');

  const client = {
    id: clientId,
    name: cleanText(clientData.name, 'New Client'),
    companyName: cleanText(clientData.companyName, 'New Company Inc'),
    countryId: countryRef.id,
    city: cleanText(clientData.city, 'New York'),
    timezone: cleanText(clientData.timezone, 'EST (UTC-5)'),
    email: cleanText(clientData.email, 'client@company.com'),
    phone,
    whatsapp: cleanText(clientData.whatsapp, phone),
    preferredLanguage: cleanText(clientData.preferredLanguage, 'English'),
    notes: cleanText(clientData.notes),
    brandId: brandRef?.id,
    developerId: developer?.id,
    sourceId: sourceRef.id,
    createdAt: now,
    updatedAt: now,
  };

  const lead = await prisma.$transaction(async (tx) => {
    await tx.client.create({ data: client });

    const seq = await nextSequence(tx, 'lead');
    const leadNumber = `LEAD-${1000 + seq}`;

    const created = await tx.lead.create({
      data: {
        id: leadId,
        leadNumber,
        title: cleanText(leadData.title, `${client.companyName} - Project Inbound`),
        clientId,
        brandId: brandRef?.id,
        serviceId: serviceRef.id,
        sourceId: sourceRef.id,
        assignedToId: assignee.id,
        statusId: statusRef.id,
        priority: cleanPriority(leadData.priority),
        expectedValue: numberOr(leadData.expectedValue, 5000),
        currency: cleanText(leadData.currency, 'USD'),
        description: cleanText(leadData.description),
        notes: cleanText(leadData.notes),
        leadHitAt: now,
        createdAt: now,
        updatedAt: now,
        archived: false,
      },
    });

    await tx.conversation.create({
      data: {
        id: `conv-${leadId}`,
        leadId,
        channelId: channelRef.id,
        startedAt: now,
      },
    });

    await addActivity(tx, leadId, user.id, 'CREATED', `Lead created by ${user.name} (${client.companyName})`, '', leadNumber);
    await recordAudit(tx, user, 'CREATE_LEAD', 'LEAD', leadId, '', leadNumber);

    if (assignee.id !== user.id) {
      await addNotification(
        tx,
        assignee.id,
        'NEW_LEAD',
        'New Lead Assigned',
        `Lead ${leadNumber} (${client.companyName}) was assigned to you by ${user.name}.`,
        leadId
      );
    }

    return created;
  });

  return toClient<Lead>(lead);
}

export async function updateLead(
  user: CrmUser,
  leadId: string,
  updates: Record<string, unknown>
): Promise<Lead> {
  if (!hasPermission(user.role, 'leads:update')) throw new ApiError(403, 'Your role cannot edit leads.');
  await assertLeadAccess(user, leadId);

  const data: Record<string, unknown> = {};
  if (typeof updates.title === 'string') data.title = updates.title;
  if (typeof updates.description === 'string') data.description = updates.description;
  if (typeof updates.notes === 'string') data.notes = updates.notes;
  if (typeof updates.currency === 'string') data.currency = updates.currency;
  if (updates.expectedValue !== undefined) data.expectedValue = numberOr(updates.expectedValue, 0);
  if (updates.priority !== undefined) data.priority = cleanPriority(updates.priority);
  if (updates.leadHitAt !== undefined) {
    try {
      data.leadHitAt = toDate(updates.leadHitAt);
    } catch {
      throw new ApiError(400, 'Invalid lead hit date.');
    }
  }
  if (typeof updates.serviceId === 'string') {
    const service = await prisma.serviceType.findUnique({ where: { id: updates.serviceId } });
    if (!service) throw new ApiError(400, 'Unknown service.');
    data.serviceId = service.id;
  }
  if (typeof updates.sourceId === 'string' && updates.sourceId) {
    const source = await prisma.channelSource.findUnique({ where: { id: updates.sourceId } });
    if (!source) throw new ApiError(400, 'Unknown source / channel.');
    data.sourceId = source.id;
  }
  if (updates.brandId !== undefined) {
    if (updates.brandId === null || updates.brandId === '') {
      data.brandId = null;
    } else if (typeof updates.brandId === 'string') {
      const brand = await prisma.brand.findUnique({ where: { id: updates.brandId } });
      if (!brand) throw new ApiError(400, 'Unknown brand.');
      data.brandId = brand.id;
    }
  }
  if (typeof updates.statusId === 'string') {
    const status = await prisma.leadStatus.findUnique({ where: { id: updates.statusId } });
    if (!status) throw new ApiError(400, 'Unknown lead status.');
    data.statusId = status.id;
  }

  const updated = await prisma.$transaction(async (tx) => {
    const lead = await tx.lead.update({ where: { id: leadId }, data });
    await addActivity(tx, leadId, user.id, 'NOTE', `Lead details updated by ${user.name}`);
    await recordAudit(tx, user, 'UPDATE_LEAD', 'LEAD', leadId);
    return lead;
  });

  return toClient<Lead>(updated);
}

export async function reassignLead(
  user: CrmUser,
  leadId: string,
  newSalesUserId: string,
  reason: string
): Promise<Lead> {
  if (!hasPermission(user.role, 'leads:assign')) throw new ApiError(403, 'Your role cannot reassign leads.');
  if (!newSalesUserId) throw new ApiError(400, 'A new salesperson is required.');

  const [targetLead, newUser] = await Promise.all([
    prisma.lead.findUnique({ where: { id: leadId } }),
    prisma.user.findUnique({ where: { id: newSalesUserId } }),
  ]);
  if (!targetLead) throw new ApiError(404, 'Lead not found.');
  if (!newUser || newUser.status !== 'ACTIVE') throw new ApiError(400, 'Target salesperson is invalid.');

  const oldUser = await prisma.user.findUnique({ where: { id: targetLead.assignedToId } });
  const currentStatus = await prisma.leadStatus.findUnique({ where: { id: targetLead.statusId } });
  const now = new Date();
  const safeReason = cleanText(reason, 'Reassigned');
  const wasUnassigned = currentStatus?.systemKey === 'UNASSIGNED';

  const updated = await prisma.$transaction(async (tx) => {
    let nextStatusId = targetLead.statusId;
    if (wasUnassigned) {
      const assignedStatus = await getStageByKey(tx, 'ASSIGNED');
      if (assignedStatus) nextStatusId = assignedStatus.id;
    }

    const lead = await tx.lead.update({
      where: { id: leadId },
      data: { assignedToId: newUser.id, statusId: nextStatusId, updatedAt: now },
    });

    await tx.leadAssignment.create({
      data: {
        id: newId('asg'),
        leadId,
        assignedFromId: oldUser ? oldUser.id : undefined,
        assignedToId: newUser.id,
        assignedById: user.id,
        assignedAt: now,
        reason: safeReason,
      },
    });

    const description = `Reassigned from ${oldUser?.name || 'Unassigned'} to ${newUser.name}. Reason: ${safeReason}`;
    await addActivity(tx, leadId, user.id, 'ASSIGNMENT', description, oldUser?.name, newUser.name);
    await recordAudit(tx, user, 'REASSIGN_LEAD', 'LEAD', leadId, oldUser?.name, newUser.name);
    await addNotification(
      tx,
      newUser.id,
      'LEAD_REASSIGNED',
      'Lead Reassigned to You',
      `Lead ${targetLead.leadNumber} has been reassigned to you. Reason: ${safeReason}`,
      leadId
    );

    return lead;
  });

  return toClient<Lead>(updated);
}

export async function changeLeadStatus(
  user: CrmUser,
  leadId: string,
  newStatusId: string,
  notes?: string
): Promise<Lead> {
  if (!hasPermission(user.role, 'leads:update')) throw new ApiError(403, 'Your role cannot change lead status.');
  await assertLeadAccess(user, leadId);

  const targetLead = await prisma.lead.findUnique({ where: { id: leadId } });
  if (!targetLead) throw new ApiError(404, 'Lead not found.');
  const [previousStatus, newStatus] = await Promise.all([
    prisma.leadStatus.findUnique({ where: { id: targetLead.statusId } }),
    prisma.leadStatus.findUnique({ where: { id: newStatusId } }),
  ]);
  if (!newStatus) throw new ApiError(400, 'Unknown lead status.');

  const updated = await prisma.$transaction(async (tx) => {
    const lead = await tx.lead.update({
      where: { id: leadId },
      data: { statusId: newStatus.id, updatedAt: new Date() },
    });
    const desc = `Status changed from ${previousStatus?.name || 'Previous'} to ${newStatus.name}${notes ? ` - ${notes}` : ''}`;
    await addActivity(tx, leadId, user.id, 'STATUS_CHANGE', desc, previousStatus?.name, newStatus.name);
    await recordAudit(tx, user, 'STATUS_CHANGE', 'LEAD', leadId, previousStatus?.name, newStatus.name);
    if (targetLead.assignedToId !== user.id) {
      await addNotification(
        tx,
        targetLead.assignedToId,
        'LEAD_STATUS_CHANGED',
        'Lead Status Updated',
        `Lead ${targetLead.leadNumber} moved from ${previousStatus?.name || 'Previous'} to ${newStatus.name}.`,
        leadId,
        { entityType: 'LEAD', entityId: leadId, actionUrl: `/leads/${leadId}` }
      );
    }
    return lead;
  });

  return toClient<Lead>(updated);
}

export async function archiveLead(user: CrmUser, leadId: string): Promise<Lead> {
  if (!hasPermission(user.role, 'leads:archive')) throw new ApiError(403, 'Your role cannot archive leads.');
  await assertLeadAccess(user, leadId);
  const updated = await prisma.$transaction(async (tx) => {
    const lead = await tx.lead.update({ where: { id: leadId }, data: { archived: true } });
    await addActivity(tx, leadId, user.id, 'STATUS_CHANGE', `Lead archived by ${user.name}`);
    await recordAudit(tx, user, 'ARCHIVE_LEAD', 'LEAD', leadId);
    return lead;
  });
  return toClient<Lead>(updated);
}

export async function deleteLead(user: CrmUser, leadId: string): Promise<void> {
  if (!hasPermission(user.role, 'leads:delete')) throw new ApiError(403, 'Only administrators can permanently delete leads.');
  const lead = await prisma.lead.findUnique({ where: { id: leadId } });
  if (!lead) throw new ApiError(404, 'Lead not found.');

  await prisma.$transaction(async (tx) => {
    await tx.proposal.deleteMany({ where: { leadId } });
    await tx.followUp.deleteMany({ where: { leadId } });
    await tx.meeting.deleteMany({ where: { leadId } });
    await tx.message.deleteMany({ where: { leadId } });
    await tx.conversation.deleteMany({ where: { leadId } });
    await tx.leadActivity.deleteMany({ where: { leadId } });
    await tx.leadAssignment.deleteMany({ where: { leadId } });
    await tx.notification.updateMany({ where: { relatedLeadId: leadId }, data: { relatedLeadId: null } });
    await tx.lead.delete({ where: { id: leadId } });
    await recordAudit(tx, user, 'DELETE_LEAD', 'LEAD', leadId, lead.leadNumber);
  });
}

export async function bulkAssignLeads(
  user: CrmUser,
  leadIds: unknown,
  newSalesUserId: string,
  reason: string
): Promise<void> {
  if (!hasPermission(user.role, 'leads:assign')) throw new ApiError(403, 'Your role cannot reassign leads.');
  if (!Array.isArray(leadIds)) throw new ApiError(400, 'leadIds must be an array.');
  for (const id of leadIds) {
    if (typeof id !== 'string') continue;
    await reassignLead(user, id, newSalesUserId, reason || 'Bulk reassigned from Leads directory');
  }
}

export async function bulkUpdateLeadStatus(
  user: CrmUser,
  leadIds: unknown,
  newStatusId: string
): Promise<void> {
  if (!hasPermission(user.role, 'leads:update')) throw new ApiError(403, 'Your role cannot change lead status.');
  if (!Array.isArray(leadIds)) throw new ApiError(400, 'leadIds must be an array.');
  for (const id of leadIds) {
    if (typeof id !== 'string') continue;
    await changeLeadStatus(user, id, newStatusId, 'Bulk status update');
  }
}

export async function updateClient(
  user: CrmUser,
  clientId: string,
  updates: Record<string, unknown>
): Promise<Client> {
  if (!hasPermission(user.role, 'leads:update')) throw new ApiError(403, 'Your role cannot edit clients.');
  const client = await prisma.client.findUnique({ where: { id: clientId } });
  if (!client) throw new ApiError(404, 'Client not found.');

  if (!canViewAllLeads(user.role)) {
    const access = await prisma.lead.findFirst({ where: { clientId, assignedToId: user.id } });
    if (!access) throw new ApiError(403, 'You do not have access to this client.');
  }

  const data: Record<string, unknown> = {};
  for (const key of [
    'name',
    'companyName',
    'city',
    'timezone',
    'email',
    'phone',
    'whatsapp',
    'preferredLanguage',
    'notes',
    'billingEmail',
    'billingAddress',
    'taxId',
  ] as const) {
    if (typeof updates[key] === 'string') data[key] = updates[key];
  }
  if (typeof updates.countryId === 'string') {
    const country = await prisma.country.findUnique({ where: { id: updates.countryId } });
    if (!country) throw new ApiError(400, 'Unknown country.');
    data.countryId = country.id;
  }
  if (updates.developerId !== undefined) {
    if (updates.developerId === null || updates.developerId === '') {
      data.developerId = null;
    } else if (typeof updates.developerId === 'string') {
      const dev = await prisma.developer.findUnique({ where: { id: updates.developerId } });
      if (!dev || !dev.active) throw new ApiError(400, 'Unknown or inactive developer.');
      data.developerId = dev.id;
    }
  }
  if (updates.sourceId !== undefined) {
    if (updates.sourceId === null || updates.sourceId === '') {
      data.sourceId = null;
    } else if (typeof updates.sourceId === 'string') {
      const src = await prisma.channelSource.findUnique({ where: { id: updates.sourceId } });
      if (!src) throw new ApiError(400, 'Unknown source / channel.');
      data.sourceId = src.id;
    }
  }
  if (updates.brandId !== undefined) {
    if (updates.brandId === null || updates.brandId === '') {
      data.brandId = null;
    } else if (typeof updates.brandId === 'string') {
      const brand = await prisma.brand.findUnique({ where: { id: updates.brandId } });
      if (!brand) throw new ApiError(400, 'Unknown brand.');
      data.brandId = brand.id;
    }
  }

  const updated = await prisma.client.update({ where: { id: clientId }, data });
  return toClient<Client>(updated);
}
