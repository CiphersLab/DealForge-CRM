import { prisma } from '@/lib/prisma';
import { newId, numberOr, optionalString, stringArray, toClient, toDate } from '@/lib/ids';
import { addActivity, addNotification, nextSequence, recordAudit } from '@/server/audit';
import { ApiError, assertLeadAccess } from '@/server/authz';
import { hasPermission } from '@/lib/permissions';
import { getStageByKey } from '@/server/stages';
import type { PackageTier, Prisma, ProposalStatus } from '@prisma/client';
import type { Package, Proposal, User as CrmUser } from '@/types/crm';

const PACKAGE_TIERS: PackageTier[] = ['BASIC', 'PROFESSIONAL', 'ENTERPRISE', 'CUSTOM'];
const PROPOSAL_STATUSES: ProposalStatus[] = [
  'DRAFT',
  'GENERATED',
  'SENT',
  'VIEWED',
  'ACCEPTED',
  'REJECTED',
  'EXPIRED',
];

// ---------------------------------------------------------------------------
// Packages (admin-managed catalog)
// ---------------------------------------------------------------------------

export async function createPackage(user: CrmUser, data: Record<string, unknown>): Promise<Package> {
  if (!hasPermission(user.role, 'packages:manage')) throw new ApiError(403, 'Your role cannot manage packages.');
  const pkg = await prisma.$transaction(async (tx) => {
    const created = await tx.package.create({
      data: {
        id: newId('pkg'),
        name: typeof data.name === 'string' && data.name ? data.name : 'Custom Package',
        tier: PACKAGE_TIERS.includes(data.tier as PackageTier) ? (data.tier as PackageTier) : 'CUSTOM',
        description: typeof data.description === 'string' ? data.description : '',
        features: stringArray(data.features),
        price: numberOr(data.price, 5000),
        currency: typeof data.currency === 'string' ? data.currency : 'USD',
        deliveryDays: Math.round(numberOr(data.deliveryDays, 30)),
        terms:
          typeof data.terms === 'string' && data.terms
            ? data.terms
            : '50% deposit, 50% upon delivery.',
        active: data.active === undefined ? true : Boolean(data.active),
        badge: optionalString(data.badge),
        imageUrl:
          optionalString(data.imageUrl) ||
          'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=400&auto=format&fit=crop&q=80',
      },
    });
    await recordAudit(tx, user, 'CREATE_PACKAGE', 'PACKAGE', created.id, '', created.name);
    return created;
  });
  return toClient<Package>(pkg);
}

export async function updatePackage(
  user: CrmUser,
  pkgId: string,
  updates: Record<string, unknown>
): Promise<Package> {
  if (!hasPermission(user.role, 'packages:manage')) throw new ApiError(403, 'Your role cannot manage packages.');
  const existing = await prisma.package.findUnique({ where: { id: pkgId } });
  if (!existing) throw new ApiError(404, 'Package not found.');

  const data: Record<string, unknown> = {};
  if (typeof updates.name === 'string') data.name = updates.name;
  if (PACKAGE_TIERS.includes(updates.tier as PackageTier)) data.tier = updates.tier;
  if (typeof updates.description === 'string') data.description = updates.description;
  if (updates.features !== undefined) data.features = stringArray(updates.features);
  if (updates.price !== undefined) data.price = numberOr(updates.price, existing.price);
  if (typeof updates.currency === 'string') data.currency = updates.currency;
  if (updates.deliveryDays !== undefined) {
    data.deliveryDays = Math.round(numberOr(updates.deliveryDays, existing.deliveryDays));
  }
  if (typeof updates.terms === 'string') data.terms = updates.terms;
  if (updates.active !== undefined) data.active = Boolean(updates.active);
  if (updates.badge === null) data.badge = null;
  else if (typeof updates.badge === 'string') data.badge = updates.badge;
  if (updates.imageUrl === null) data.imageUrl = null;
  else if (typeof updates.imageUrl === 'string') data.imageUrl = updates.imageUrl;

  const pkg = await prisma.$transaction(async (tx) => {
    const updated = await tx.package.update({ where: { id: pkgId }, data });
    await recordAudit(tx, user, 'UPDATE_PACKAGE', 'PACKAGE', pkgId);
    return updated;
  });
  return toClient<Package>(pkg);
}

export async function deletePackage(user: CrmUser, pkgId: string): Promise<void> {
  if (!hasPermission(user.role, 'packages:manage')) throw new ApiError(403, 'Your role cannot manage packages.');
  const existing = await prisma.package.findUnique({ where: { id: pkgId } });
  if (!existing) throw new ApiError(404, 'Package not found.');

  await prisma.$transaction(async (tx) => {
    // Keep historical proposals intact; they retain packageName as a snapshot.
    await tx.proposal.updateMany({ where: { packageId: pkgId }, data: { packageId: null } });
    await tx.package.delete({ where: { id: pkgId } });
    await recordAudit(tx, user, 'DELETE_PACKAGE', 'PACKAGE', pkgId);
  });
}

// ---------------------------------------------------------------------------
// Proposals
// ---------------------------------------------------------------------------

async function applyLeadStatus(
  tx: Prisma.TransactionClient,
  user: CrmUser,
  leadId: string,
  stageKey: 'WON' | 'LOST',
  note: string
): Promise<void> {
  const lead = await tx.lead.findUnique({ where: { id: leadId } });
  if (!lead) return;
  const oldStatus = await tx.leadStatus.findUnique({ where: { id: lead.statusId } });
  const newStatus = await getStageByKey(tx, stageKey);
  if (!newStatus || newStatus.id === oldStatus?.id) return;
  await tx.lead.update({ where: { id: leadId }, data: { statusId: newStatus.id, updatedAt: new Date() } });
  const desc = `Status changed from ${oldStatus?.name || 'Previous'} to ${newStatus.name} - ${note}`;
  await addActivity(tx, leadId, user.id, 'STATUS_CHANGE', desc, oldStatus?.name, newStatus.name);
  await recordAudit(tx, user, 'STATUS_CHANGE', 'LEAD', leadId, oldStatus?.name, newStatus.name);
}

export async function createProposal(
  user: CrmUser,
  data: Record<string, unknown>
): Promise<Proposal> {
  if (!hasPermission(user.role, 'proposals:create')) throw new ApiError(403, 'Your role cannot create proposals.');
  const leadId = typeof data.leadId === 'string' ? data.leadId : '';
  if (!leadId) throw new ApiError(400, 'Lead id is required.');
  const lead = await assertLeadAccess(user, leadId);
  const leadClient = await prisma.client.findUnique({ where: { id: lead.clientId } });
  const defaultBrand = await prisma.brand.findFirst({ where: { active: true, isDefault: true } });
  const brandId = optionalString(data.brandId) || lead.brandId || leadClient?.brandId || defaultBrand?.id;

  const packageId = typeof data.packageId === 'string' && data.packageId ? data.packageId : undefined;
  const pkg = packageId ? await prisma.package.findUnique({ where: { id: packageId } }) : null;

  let validUntil: Date;
  try {
    validUntil =
      data.validUntil !== undefined ? toDate(data.validUntil) : new Date(Date.now() + 30 * 86400000);
  } catch {
    throw new ApiError(400, 'Invalid validity date.');
  }

  const year = new Date().getFullYear();
  const proposal = await prisma.$transaction(async (tx) => {
    const seq = await nextSequence(tx, 'proposal');
    const proposalNumber = `PROP-${year}-${100 + seq}`;

    const created = await tx.proposal.create({
      data: {
        id: newId('prop'),
        proposalNumber,
        leadId,
        clientId: lead.clientId,
        brandId,
        createdById: user.id,
        templateId: optionalString(data.templateId),
        title: typeof data.title === 'string' && data.title ? data.title : 'Implementation Proposal',
        projectOverview: typeof data.projectOverview === 'string' ? data.projectOverview : '',
        requirements: stringArray(data.requirements),
        scope: stringArray(data.scope),
        deliverables: stringArray(data.deliverables),
        packageId: pkg?.id,
        packageName: optionalString(data.packageName) || pkg?.name,
        subtotal: numberOr(data.subtotal, 8000),
        discount: numberOr(data.discount, 0),
        tax: numberOr(data.tax, 0),
        total: numberOr(data.total, 8000),
        currency: typeof data.currency === 'string' && data.currency ? data.currency : lead.currency || 'USD',
        status: 'GENERATED',
        validUntil,
        terms:
          typeof data.terms === 'string' && data.terms
            ? data.terms
            : '50% upfront deposit upon contract execution, 50% upon delivery sign-off.',
        pdfGenerated: true,
      },
    });

    await addActivity(
      tx,
      leadId,
      user.id,
      'PROPOSAL_CREATED',
      `Generated Proposal ${proposalNumber} ($${created.total.toLocaleString()} ${created.currency})`
    );
    await recordAudit(tx, user, 'CREATE_PROPOSAL', 'PROPOSAL', created.id, '', proposalNumber);
    await addNotification(
      tx,
      user.id,
      'PROPOSAL_READY',
      'Proposal Created',
      `Proposal ${proposalNumber} is ready for client review and PDF export.`,
      leadId
    );

    return created;
  });

  return toClient<Proposal>(proposal);
}

export async function updateProposalStatus(
  user: CrmUser,
  proposalId: string,
  status: unknown
): Promise<Proposal> {
  if (!hasPermission(user.role, 'proposals:update_status')) {
    throw new ApiError(403, 'Your role cannot update proposal status.');
  }
  if (!PROPOSAL_STATUSES.includes(status as ProposalStatus)) {
    throw new ApiError(400, 'Invalid proposal status.');
  }
  const nextStatus = status as ProposalStatus;
  const proposal = await prisma.proposal.findUnique({ where: { id: proposalId } });
  if (!proposal) throw new ApiError(404, 'Proposal not found.');
  const lead = await assertLeadAccess(user, proposal.leadId);

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.proposal.update({
      where: { id: proposalId },
      data: { status: nextStatus, updatedAt: new Date() },
    });

    await addActivity(
      tx,
      proposal.leadId,
      user.id,
      'PROPOSAL_CREATED',
      `Proposal ${proposal.proposalNumber} status updated to ${nextStatus}`
    );
    await recordAudit(tx, user, 'PROPOSAL_STATUS_UPDATE', 'PROPOSAL', proposalId, proposal.status, nextStatus);

    const recipients = new Set<string>([proposal.createdById, lead.assignedToId]);
    recipients.delete(user.id);
    for (const recipientId of recipients) {
      await addNotification(
        tx,
        recipientId,
        'PROPOSAL_STATUS_CHANGED',
        `Proposal ${nextStatus === 'ACCEPTED' ? 'Accepted' : nextStatus === 'REJECTED' ? 'Rejected' : 'Updated'}`,
        `Proposal ${proposal.proposalNumber} status changed from ${proposal.status} to ${nextStatus}.`,
        proposal.leadId,
        { entityType: 'PROPOSAL', entityId: proposalId, actionUrl: `/proposals` }
      );
    }

    if (nextStatus === 'ACCEPTED') {
      await applyLeadStatus(
        tx,
        user,
        proposal.leadId,
        'WON',
        `Proposal ${proposal.proposalNumber} was ACCEPTED by client!`
      );
    } else if (nextStatus === 'REJECTED') {
      await applyLeadStatus(
        tx,
        user,
        proposal.leadId,
        'LOST',
        `Proposal ${proposal.proposalNumber} was rejected by client.`
      );
    }

    return result;
  });

  return toClient<Proposal>(updated);
}

export async function deleteProposal(user: CrmUser, proposalId: string): Promise<void> {
  if (!hasPermission(user.role, 'proposals:delete')) {
    throw new ApiError(403, 'Your role cannot delete proposals.');
  }
  const proposal = await prisma.proposal.findUnique({ where: { id: proposalId } });
  if (!proposal) throw new ApiError(404, 'Proposal not found.');
  await assertLeadAccess(user, proposal.leadId);

  await prisma.$transaction(async (tx) => {
    await tx.invoice.updateMany({ where: { proposalId }, data: { proposalId: null } });
    await tx.billingPlan.updateMany({ where: { proposalId }, data: { proposalId: null } });
    await tx.proposal.delete({ where: { id: proposalId } });
    await addActivity(
      tx,
      proposal.leadId,
      user.id,
      'NOTE',
      `Deleted proposal ${proposal.proposalNumber} (${proposal.title})`
    );
    await recordAudit(tx, user, 'DELETE_PROPOSAL', 'PROPOSAL', proposalId, proposal.proposalNumber);
  });
}
