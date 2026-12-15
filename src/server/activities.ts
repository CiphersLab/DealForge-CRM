import { prisma } from '@/lib/prisma';
import { newId, numberOr, stringArray, toClient, toDate } from '@/lib/ids';
import { addActivity, addNotification, recordAudit } from '@/server/audit';
import { ApiError, assertLeadAccess, isAdmin } from '@/server/authz';
import { canViewAllLeads, hasPermission } from '@/lib/permissions';
import { getStageByKey } from '@/server/stages';
import type { MeetingStatus, SenderType } from '@prisma/client';
import type { FollowUp, Meeting, Message, User as CrmUser } from '@/types/crm';

const SENDER_TYPES: SenderType[] = ['CLIENT', 'SALES', 'AI'];
const MEETING_STATUSES: MeetingStatus[] = [
  'UPLOADING',
  'PROCESSING',
  'TRANSCRIBING',
  'ANALYZING',
  'COMPLETED',
  'FAILED',
];

export async function sendMessage(
  user: CrmUser,
  leadId: string,
  messageText: unknown,
  channelIdInput: unknown,
  senderType: unknown,
  aiGenerated: unknown,
  suggestedTone: unknown
): Promise<Message> {
  if (!hasPermission(user.role, 'messages:send')) throw new ApiError(403, 'Your role cannot send messages.');
  const lead = await assertLeadAccess(user, leadId);
  const text = typeof messageText === 'string' ? messageText.trim() : '';
  if (!text) throw new ApiError(400, 'Message text is required.');
  const requestedChannelId = typeof channelIdInput === 'string' ? channelIdInput : '';
  const channelRow =
    (requestedChannelId
      ? await prisma.channelSource.findFirst({
          where: { id: requestedChannelId, active: true, canBeChannel: true },
        })
      : null) ||
    (await prisma.channelSource.findFirst({
      where: { active: true, canBeChannel: true },
      orderBy: { order: 'asc' },
    }));
  if (!channelRow) throw new ApiError(400, 'No active channel is configured. Add one in Settings → Channels & Sources.');
  const channelId = channelRow.id;
  const channelName = channelRow.name;
  const safeSender: SenderType = SENDER_TYPES.includes(senderType as SenderType)
    ? (senderType as SenderType)
    : 'SALES';

  const now = new Date();
  const message = await prisma.$transaction(async (tx) => {
    let conversation = await tx.conversation.findFirst({ where: { leadId, channelId } });
    if (!conversation) {
      conversation = await tx.conversation.create({
        data: { id: newId('conv'), leadId, channelId, startedAt: now },
      });
    }

    const created = await tx.message.create({
      data: {
        id: newId('msg'),
        conversationId: conversation.id,
        leadId,
        senderType: safeSender,
        senderId: safeSender === 'CLIENT' ? 'client' : user.id,
        message: text,
        messageAt: now,
        aiGenerated: Boolean(aiGenerated) && safeSender === 'AI',
        channelId,
        suggestedTone: typeof suggestedTone === 'string' ? suggestedTone : undefined,
      },
    });

    const snippet = text.length > 50 ? `${text.slice(0, 50)}...` : text;
    await addActivity(
      tx,
      leadId,
      user.id,
      'MESSAGE',
      `${safeSender === 'CLIENT' ? 'Client' : 'Salesperson'} message sent via ${channelName}: "${snippet}"`
    );

    if (safeSender === 'CLIENT' && lead.assignedToId !== user.id) {
      await addNotification(
        tx,
        lead.assignedToId,
        'CLIENT_MESSAGE',
        'New Client Message',
        `${text.length > 140 ? `${text.slice(0, 140)}…` : text}`,
        leadId,
        { entityType: 'LEAD', entityId: leadId, actionUrl: `/leads/${leadId}` }
      );
    }

    // A client reply to a lead in the NEW automation stage moves it to the CONTACTED stage.
    if (safeSender === 'CLIENT') {
      const currentStatus = await tx.leadStatus.findUnique({ where: { id: lead.statusId } });
      if (currentStatus?.systemKey === 'NEW') {
        const contacted = await getStageByKey(tx, 'CONTACTED');
        if (contacted && contacted.id !== currentStatus.id) {
          await tx.lead.update({ where: { id: leadId }, data: { statusId: contacted.id, updatedAt: now } });
          await addActivity(
            tx,
            leadId,
            user.id,
            'STATUS_CHANGE',
            `Status changed from ${currentStatus.name} to ${contacted.name} - Client responded to outreach`,
            currentStatus.name,
            contacted.name
          );
          await recordAudit(tx, user, 'STATUS_CHANGE', 'LEAD', leadId, currentStatus.name, contacted.name);
        }
      }
    }

    return created;
  });

  return toClient<Message>(message);
}

export async function createFollowUp(user: CrmUser, data: Record<string, unknown>): Promise<FollowUp> {
  if (!hasPermission(user.role, 'followups:manage')) throw new ApiError(403, 'Your role cannot manage follow-ups.');
  const leadId = typeof data.leadId === 'string' ? data.leadId : '';
  if (!leadId) throw new ApiError(400, 'Lead id is required.');
  await assertLeadAccess(user, leadId);

  const assignedToId =
    isAdmin(user) && typeof data.assignedToId === 'string' && data.assignedToId
      ? data.assignedToId
      : user.id;
  const assignee = await prisma.user.findUnique({ where: { id: assignedToId } });
  if (!assignee || assignee.status !== 'ACTIVE') throw new ApiError(400, 'Assigned user is invalid.');

  const now = new Date();
  let scheduledAt: Date;
  try {
    scheduledAt = data.scheduledAt !== undefined ? toDate(data.scheduledAt) : new Date(Date.now() + 86400000);
  } catch {
    throw new ApiError(400, 'Invalid follow-up date.');
  }
  let reminderAt: Date;
  try {
    reminderAt = data.reminderAt !== undefined ? toDate(data.reminderAt) : now;
  } catch {
    reminderAt = now;
  }
  const requestedChannelId = typeof data.channelId === 'string' ? data.channelId : '';
  const channelRow =
    (requestedChannelId
      ? await prisma.channelSource.findFirst({
          where: { id: requestedChannelId, active: true, canBeChannel: true },
        })
      : null) ||
    (await prisma.channelSource.findFirst({
      where: { active: true, canBeChannel: true },
      orderBy: { order: 'asc' },
    }));
  if (!channelRow) throw new ApiError(400, 'No active channel is configured. Add one in Settings → Channels & Sources.');
  const channelId = channelRow.id;
  const channelName = channelRow.name;
  const notes = typeof data.notes === 'string' ? data.notes : '';
  const message = typeof data.message === 'string' ? data.message : '';

  const followUp = await prisma.$transaction(async (tx) => {
    const created = await tx.followUp.create({
      data: {
        id: newId('fu'),
        leadId,
        assignedToId,
        scheduledAt,
        channelId,
        status: 'SCHEDULED',
        notes,
        reminderAt,
        message,
        createdById: user.id,
        createdAt: now,
      },
    });

    const newStatus = await getStageByKey(tx, 'FOLLOW_UP_SCHEDULED');
    if (newStatus) {
      const lead = await tx.lead.findUnique({ where: { id: leadId } });
      const oldStatus = lead
        ? await tx.leadStatus.findUnique({ where: { id: lead.statusId } })
        : null;
      if (lead && lead.statusId !== newStatus.id) {
        await tx.lead.update({ where: { id: leadId }, data: { statusId: newStatus.id, updatedAt: now } });
        const desc = `Status changed from ${oldStatus?.name || 'Previous'} to ${newStatus.name} - Scheduled follow-up for ${scheduledAt.toLocaleDateString()}`;
        await addActivity(tx, leadId, user.id, 'STATUS_CHANGE', desc, oldStatus?.name, newStatus.name);
        await recordAudit(tx, user, 'STATUS_CHANGE', 'LEAD', leadId, oldStatus?.name, newStatus.name);
      }
    }

    await addActivity(
      tx,
      leadId,
      user.id,
      'FOLLOWUP_SCHEDULED',
      `Follow-up scheduled via ${channelName} on ${scheduledAt.toLocaleString()}`
    );
    await addNotification(
      tx,
      assignedToId,
      'FOLLOW_UP_REMINDER',
      'Follow-up Scheduled',
      `Follow-up scheduled for ${scheduledAt.toLocaleString()}`,
      leadId,
      { entityType: 'LEAD', entityId: leadId, actionUrl: `/leads/${leadId}` }
    );

    return created;
  });

  return toClient<FollowUp>(followUp);
}

async function getAccessibleFollowUp(user: CrmUser, followUpId: string) {
  const followUp = await prisma.followUp.findUnique({ where: { id: followUpId } });
  if (!followUp) throw new ApiError(404, 'Follow-up not found.');
  if (!canViewAllLeads(user.role) && followUp.assignedToId !== user.id) {
    const lead = await prisma.lead.findUnique({ where: { id: followUp.leadId } });
    if (!lead || lead.assignedToId !== user.id) {
      throw new ApiError(403, 'You do not have access to this follow-up.');
    }
  }
  return followUp;
}

export async function completeFollowUp(
  user: CrmUser,
  followUpId: string,
  notes?: string
): Promise<FollowUp> {
  if (!hasPermission(user.role, 'followups:manage')) throw new ApiError(403, 'Your role cannot manage follow-ups.');
  const followUp = await getAccessibleFollowUp(user, followUpId);
  const now = new Date();

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.followUp.update({
      where: { id: followUpId },
      data: {
        status: 'COMPLETED',
        completedAt: now,
        notes: notes ? `${followUp.notes} [Done: ${notes}]` : followUp.notes,
      },
    });
    const channelRow = await tx.channelSource.findUnique({ where: { id: followUp.channelId } });
    await addActivity(tx, followUp.leadId, user.id, 'FOLLOWUP_COMPLETED', `Completed follow-up (${channelRow?.name || 'Follow-up'})`);
    return result;
  });

  return toClient<FollowUp>(updated);
}

export async function rescheduleFollowUp(
  user: CrmUser,
  followUpId: string,
  newDate: unknown,
  newTime: unknown
): Promise<FollowUp> {
  if (!hasPermission(user.role, 'followups:manage')) throw new ApiError(403, 'Your role cannot manage follow-ups.');
  await getAccessibleFollowUp(user, followUpId);
  if (typeof newDate !== 'string' || !newDate) throw new ApiError(400, 'A new date is required.');
  const time = typeof newTime === 'string' && newTime ? newTime : '12:00';
  const combined = new Date(`${newDate}T${time}:00`);
  if (Number.isNaN(combined.getTime())) throw new ApiError(400, 'Invalid date/time.');

  const updated = await prisma.followUp.update({
    where: { id: followUpId },
    data: { scheduledAt: combined, status: 'SCHEDULED' },
  });
  return toClient<FollowUp>(updated);
}

export async function saveMeeting(user: CrmUser, data: Record<string, unknown>): Promise<Meeting> {
  if (!hasPermission(user.role, 'meetings:manage')) throw new ApiError(403, 'Your role cannot manage meetings.');
  const leadId = typeof data.leadId === 'string' ? data.leadId : '';
  if (!leadId) throw new ApiError(400, 'Lead id is required.');
  await assertLeadAccess(user, leadId);

  const meetingId = typeof data.id === 'string' && data.id ? data.id : newId('meet');
  const existing = await prisma.meeting.findUnique({ where: { id: meetingId } });
  if (existing && existing.leadId !== leadId) {
    throw new ApiError(400, 'Meeting does not belong to this lead.');
  }

  let meetingDate: Date;
  try {
    meetingDate = data.meetingDate !== undefined ? toDate(data.meetingDate) : new Date();
  } catch {
    meetingDate = new Date();
  }
  const processingStatus: MeetingStatus = MEETING_STATUSES.includes(data.processingStatus as MeetingStatus)
    ? (data.processingStatus as MeetingStatus)
    : 'COMPLETED';

  const fields = {
    leadId,
    title: typeof data.title === 'string' && data.title ? data.title : 'Client Discovery Session',
    meetingDate,
    durationMinutes: Math.round(numberOr(data.durationMinutes, 0)),
    audioFileName: typeof data.audioFileName === 'string' ? data.audioFileName : undefined,
    audioFileSize: typeof data.audioFileSize === 'string' ? data.audioFileSize : undefined,
    audioUrl: typeof data.audioUrl === 'string' ? data.audioUrl : undefined,
    transcriptText: typeof data.transcriptText === 'string' ? data.transcriptText : undefined,
    processingStatus,
    summary: typeof data.summary === 'string' ? data.summary : undefined,
    requirements: stringArray(data.requirements),
    servicesRequested: stringArray(data.servicesRequested),
    budget: typeof data.budget === 'string' ? data.budget : undefined,
    timeline: typeof data.timeline === 'string' ? data.timeline : undefined,
    concerns: stringArray(data.concerns),
    objections: stringArray(data.objections),
    decisions: stringArray(data.decisions),
    actionItems: stringArray(data.actionItems),
    nextSteps: stringArray(data.nextSteps),
  };

  const meeting = await prisma.$transaction(async (tx) => {
    if (existing) {
      return tx.meeting.update({ where: { id: meetingId }, data: fields });
    }

    const created = await tx.meeting.create({
      data: {
        id: meetingId,
        ...fields,
        userId: user.id,
        createdAt: new Date(),
      },
    });

    await addActivity(
      tx,
      leadId,
      user.id,
      'MEETING_UPLOAD',
      `Uploaded meeting audio "${fields.audioFileName || fields.title}" and generated AI transcript`
    );
    await addNotification(
      tx,
      user.id,
      'MEETING_PROCESSING_COMPLETE',
      'Meeting Analysis Ready',
      `AI analysis and requirements extraction ready for "${fields.title}".`,
      leadId,
      { entityType: 'LEAD', entityId: leadId, actionUrl: `/leads/${leadId}` }
    );
    return created;
  });

  return toClient<Meeting>(meeting);
}
