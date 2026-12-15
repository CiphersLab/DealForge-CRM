import { handleApi, readJson } from '@/server/http';
import { requirePermission, ApiError } from '@/server/authz';
import {
  analyzeMeeting,
  chatWithAssistant,
  generateProposalDraft,
  generateReply,
  suggestFollowUp,
  summarizeLead,
} from '@/server/ai';
import type { User as CrmUser } from '@/types/crm';

function leadIdOf(body: Record<string, unknown>): string {
  const id = typeof body.leadId === 'string' ? body.leadId : '';
  if (!id) throw new ApiError(400, 'leadId is required.');
  return id;
}

const handlers: Record<string, (user: CrmUser, body: Record<string, unknown>) => Promise<unknown>> = {
  reply: (user, body) =>
    generateReply(user, leadIdOf(body), typeof body.tone === 'string' ? body.tone : 'Professional'),
  summarize: (user, body) => summarizeLead(user, leadIdOf(body)),
  chat: (user, body) =>
    chatWithAssistant(user, leadIdOf(body), typeof body.question === 'string' ? body.question : ''),
  'analyze-meeting': (user, body) =>
    analyzeMeeting(user, leadIdOf(body), typeof body.transcript === 'string' ? body.transcript : ''),
  'suggest-followup': (user, body) => suggestFollowUp(user, leadIdOf(body)),
  proposal: (user, body) =>
    generateProposalDraft(
      user,
      leadIdOf(body),
      typeof body.packageId === 'string' ? body.packageId : undefined
    ),
};

export async function POST(req: Request, { params }: { params: Promise<{ action: string }> }) {
  return handleApi(async () => {
    const user = await requirePermission('ai:use');
    const { action } = await params;
    const handler = handlers[action];
    if (!handler) throw new ApiError(404, 'Unknown AI action.');
    return handler(user, await readJson(req));
  });
}
