import { GoogleGenAI } from '@google/genai';
import { prisma } from '@/lib/prisma';
import { ApiError, assertLeadAccess } from '@/server/authz';
import type { User as CrmUser } from '@/types/crm';

interface AiRuntime {
  ai: GoogleGenAI;
  model: string;
  temperature: number;
  maxOutputTokens: number;
  settings: {
    enableReplies: boolean;
    enableSummaries: boolean;
    enableTranscription: boolean;
    enableProposals: boolean;
    enableFollowUps: boolean;
  };
}

async function getRuntime(feature: keyof AiRuntime['settings']): Promise<AiRuntime> {
  const settings = await prisma.aiSettings.findUnique({ where: { id: 'default' } });
  const resolved = settings ?? {
    provider: 'gemini' as const,
    model: 'gemini-3.8-flash',
    temperature: 0.7,
    maxTokens: 2048,
    enableReplies: true,
    enableSummaries: true,
    enableTranscription: true,
    enableProposals: true,
    enableFollowUps: true,
  };
  if (!resolved[feature]) {
    throw new ApiError(503, 'This AI feature is disabled in AI settings.');
  }
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || resolved.provider !== 'gemini') {
    throw new ApiError(503, 'Gemini API key is not configured; using client fallback.');
  }
  return {
    ai: new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'dealforge-crm-nextjs' } },
    }),
    model: process.env.GEMINI_MODEL || resolved.model || 'gemini-3.8-flash',
    temperature: resolved.temperature,
    maxOutputTokens: resolved.maxTokens,
    settings: {
      enableReplies: resolved.enableReplies,
      enableSummaries: resolved.enableSummaries,
      enableTranscription: resolved.enableTranscription,
      enableProposals: resolved.enableProposals,
      enableFollowUps: resolved.enableFollowUps,
    },
  };
}

async function loadLeadContext(user: CrmUser, leadId: string) {
  const lead = await assertLeadAccess(user, leadId);
  const [fullLead, messages, meetings, packages, leadStatuses] = await Promise.all([
    prisma.lead.findUnique({
      where: { id: leadId },
      include: { client: { include: { country: true } }, service: true },
    }),
    prisma.message.findMany({ where: { leadId }, orderBy: { messageAt: 'asc' }, take: 50 }),
    prisma.meeting.findMany({ where: { leadId }, orderBy: { meetingDate: 'desc' }, take: 10 }),
    prisma.package.findMany(),
    prisma.leadStatus.findMany(),
  ]);
  if (!fullLead) throw new ApiError(404, 'Lead not found.');
  const status = leadStatuses.find((s) => s.id === lead.statusId);
  return {
    lead: fullLead,
    client: fullLead.client,
    country: fullLead.client.country,
    service: fullLead.service,
    statusName: status?.name || lead.statusId,
    messages,
    meetings,
    packages,
  };
}

function transcriptOf(messages: { senderType: string; message: string }[], limit = 6): string {
  return messages
    .slice(-limit)
    .map((m) => `${m.senderType}: ${m.message}`)
    .join('\n');
}

function parseJsonObject(text: string): Record<string, unknown> {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // fall through to brace extraction
  }
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try {
      const parsed = JSON.parse(cleaned.slice(start, end + 1));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // ignore
    }
  }
  throw new ApiError(503, 'AI response could not be parsed; using client fallback.');
}

function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

function strList(value: unknown, fallback: string[] = []): string[] {
  if (!Array.isArray(value)) return fallback;
  const items = value.filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
  return items.length ? items : fallback;
}

async function generateText(runtime: AiRuntime, prompt: string): Promise<string> {
  const response = await runtime.ai.models.generateContent({
    model: runtime.model,
    contents: prompt,
    config: {
      temperature: runtime.temperature,
      maxOutputTokens: runtime.maxOutputTokens,
    },
  });
  const text = response.text?.trim();
  if (!text) throw new ApiError(503, 'Empty AI response; using client fallback.');
  return text;
}

function aiError(error: unknown): never {
  if (error instanceof ApiError) throw error;
  console.warn('[AI] Gemini call failed, using client fallback:', error);
  throw new ApiError(503, 'Gemini call failed; using client fallback.');
}

// ---------------------------------------------------------------------------

export async function generateReply(user: CrmUser, leadId: string, tone = 'Professional') {
  try {
    const runtime = await getRuntime('enableReplies');
    const ctx = await loadLeadContext(user, leadId);
    const prompt = `You are a high-performing senior B2B Sales Executive.
Draft a personalized response to the client.
Lead details:
- Client Name: ${ctx.client.name}
- Company: ${ctx.client.companyName}
- Country: ${ctx.country.name} (Communication tone guideline: ${ctx.country.tone}, formality: ${ctx.country.formality})
- Service: ${ctx.service.name}
- Target Budget: $${ctx.lead.expectedValue}
- Desired Tone: ${tone}
- Current pipeline status: ${ctx.statusName}

Latest conversation snippet:
${transcriptOf(ctx.messages, 4) || '(no messages yet)'}

Format your response in a natural business tone matching the country guidelines. Do not include markdown meta fences, just the message body ready to send.`;

    const reply = await generateText(runtime, prompt);
    return {
      reply,
      tone: `${tone} (Gemini AI live for ${ctx.country.name || 'Client'})`,
      keyPointsCovered: ['Scope confirmation', 'Timeline expectation', 'Call to action'],
      suggestedFollowUpDate: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
      isMock: false,
    };
  } catch (error) {
    return aiError(error);
  }
}

export async function summarizeLead(user: CrmUser, leadId: string) {
  try {
    const runtime = await getRuntime('enableSummaries');
    const ctx = await loadLeadContext(user, leadId);
    const prompt = `Summarize this sales lead and current negotiation status in 2-3 concise sentences:
Client: ${ctx.client.name} (${ctx.client.companyName}, ${ctx.country.name})
Service: ${ctx.service.name}
Value: $${ctx.lead.expectedValue} ${ctx.lead.currency}
Status: ${ctx.statusName}
Priority: ${ctx.lead.priority}
Messages:
${transcriptOf(ctx.messages, 6) || '(no messages yet)'}`;

    const summary = await generateText(runtime, prompt);
    return {
      summary,
      keyTakeaways: [
        `Lead Value: $${ctx.lead.expectedValue.toLocaleString()} ${ctx.lead.currency}`,
        `Key Service: ${ctx.service.name}`,
        `Current Stage: ${ctx.statusName}`,
      ],
      isMock: false,
    };
  } catch (error) {
    return aiError(error);
  }
}

export async function chatWithAssistant(user: CrmUser, leadId: string, question: string) {
  try {
    if (!question.trim()) throw new ApiError(400, 'Question is required.');
    const runtime = await getRuntime('enableReplies');
    const ctx = await loadLeadContext(user, leadId);
    const prompt = `You are DealForge AI, an intelligent CRM Sales Assistant for the salesperson.
Answer this specific question using the provided lead context:
Lead Info:
- Client: ${ctx.client.name} (${ctx.client.companyName})
- Country: ${ctx.country.name}
- Service: ${ctx.service.name}
- Priority: ${ctx.lead.priority}
- Expected Value: $${ctx.lead.expectedValue} ${ctx.lead.currency}
- Pipeline status: ${ctx.statusName}
- Recent messages: ${transcriptOf(ctx.messages, 4) || '(none)'}

Salesperson's question: "${question}"

Provide a crisp, actionable sales response.`;

    const answer = await generateText(runtime, prompt);
    return { answer, isMock: false };
  } catch (error) {
    return aiError(error);
  }
}

export async function suggestFollowUp(user: CrmUser, leadId: string) {
  try {
    const runtime = await getRuntime('enableFollowUps');
    const ctx = await loadLeadContext(user, leadId);
    const channels = await prisma.channelSource.findMany({
      where: { active: true, canBeChannel: true },
      orderBy: { order: 'asc' },
    });
    const channelOptions = channels.length ? channels.map((c) => c.name) : ['WhatsApp', 'Email', 'Phone'];
    const prompt = `You are a sales follow-up strategist. Based on the lead and conversation, recommend the next follow-up.
Client: ${ctx.client.name} (${ctx.client.companyName})
Country tone: ${ctx.country.tone} (${ctx.country.formality} formality)
Service: ${ctx.service.name}
Expected value: $${ctx.lead.expectedValue} ${ctx.lead.currency}
Status: ${ctx.statusName}
Recent messages:
${transcriptOf(ctx.messages, 6) || '(none)'}

Return strict JSON only, no markdown, with exactly this shape:
{"suggestedDaysFromNow": number, "suggestedTime": "HH:MM", "channel": one of ${JSON.stringify(channelOptions)}, "message": string, "rationale": string}`;

    const parsed = parseJsonObject(await generateText(runtime, prompt));
    const wanted = str(parsed.channel).toLowerCase();
    const chosen =
      channels.find((c) => c.name.toLowerCase() === wanted || c.code.toLowerCase() === wanted) ||
      channels.find((c) => c.code.toLowerCase() === 'whatsapp') ||
      channels[0];
    const days = Number(parsed.suggestedDaysFromNow);
    return {
      suggestedDaysFromNow: Number.isFinite(days) && days > 0 ? Math.min(30, Math.round(days)) : 2,
      suggestedTime: str(parsed.suggestedTime, '15:00'),
      channel: chosen?.name || 'WhatsApp',
      channelId: chosen?.id,
      message: str(parsed.message, `Hi ${ctx.client.name}, following up on our recent discussion.`),
      rationale: str(parsed.rationale, 'Recommended cadence based on the current pipeline stage.'),
      isMock: false,
    };
  } catch (error) {
    return aiError(error);
  }
}

export async function analyzeMeeting(user: CrmUser, leadId: string, transcript: string) {
  try {
    if (!transcript.trim()) throw new ApiError(400, 'Transcript is required.');
    const runtime = await getRuntime('enableTranscription');
    const ctx = await loadLeadContext(user, leadId);
    const prompt = `You are a senior sales analyst. Analyze the following discovery meeting transcript for this lead.
Client: ${ctx.client.name} (${ctx.client.companyName}, ${ctx.country.name})
Service: ${ctx.service.name}
Expected value: $${ctx.lead.expectedValue} ${ctx.lead.currency}

Transcript:
${transcript}

Return strict JSON only, no markdown, with exactly these keys:
{"summary": string, "requirements": string[], "servicesRequested": string[], "budget": string, "timeline": string, "concerns": string[], "objections": string[], "decisions": string[], "actionItems": string[], "nextSteps": string[]}`;

    const parsed = parseJsonObject(await generateText(runtime, prompt));
    return {
      summary: str(parsed.summary, `Discovery session with ${ctx.client.name} from ${ctx.client.companyName}.`),
      requirements: strList(parsed.requirements, ['Confirm detailed requirements with the client']),
      servicesRequested: strList(parsed.servicesRequested, [ctx.service.name]),
      budget: str(parsed.budget, `$${ctx.lead.expectedValue.toLocaleString()} ${ctx.lead.currency}`),
      timeline: str(parsed.timeline, 'To be confirmed'),
      concerns: strList(parsed.concerns),
      objections: strList(parsed.objections),
      decisions: strList(parsed.decisions),
      actionItems: strList(parsed.actionItems, ['Send follow-up summary to the client']),
      nextSteps: strList(parsed.nextSteps, ['Share the proposal for review']),
      isMock: false,
    };
  } catch (error) {
    return aiError(error);
  }
}

export async function generateProposalDraft(user: CrmUser, leadId: string, packageId?: string) {
  try {
    const runtime = await getRuntime('enableProposals');
    const ctx = await loadLeadContext(user, leadId);
    const selectedPkg =
      ctx.packages.find((p) => p.id === packageId) ||
      ctx.packages.find((p) => p.tier === 'PROFESSIONAL') ||
      ctx.packages[0];

    if (!selectedPkg) throw new ApiError(503, 'No packages available for proposal generation.');

    const prompt = `You are a senior proposal writer at DealForge. Draft a commercial proposal for:
Client: ${ctx.client.name} (${ctx.client.companyName}, ${ctx.client.city}, ${ctx.country.name})
Service: ${ctx.service.name}
Lead status: ${ctx.statusName}
Selected package: ${selectedPkg.name} (${selectedPkg.tier}) — ${selectedPkg.description}
Package price: $${selectedPkg.price} ${selectedPkg.currency}; delivery: ${selectedPkg.deliveryDays} days; terms: ${selectedPkg.terms}
Meeting notes / recent messages:
${transcriptOf(ctx.messages, 8) || '(none)'}

Return strict JSON only, no markdown, with exactly these keys:
{"title": string, "projectOverview": string, "requirements": string[], "scope": string[], "deliverables": string[], "timeline": string, "terms": string}`;

    const parsed = parseJsonObject(await generateText(runtime, prompt));
    const subtotal = selectedPkg.price;
    const discount = Math.round(subtotal * 0.05);
    const tax = Math.round((subtotal - discount) * 0.1);
    const total = subtotal - discount + tax;

    return {
      title: str(parsed.title, `${ctx.client.companyName} - ${ctx.service.name} Implementation Proposal`),
      projectOverview: str(
        parsed.projectOverview,
        `DealForge proposes a ${ctx.service.name} engagement for ${ctx.client.companyName}.`
      ),
      requirements: strList(parsed.requirements, [`Discovery workshop for ${ctx.client.companyName}`]),
      scope: strList(parsed.scope, ['Discovery, implementation, QA and deployment']),
      deliverables: strList(parsed.deliverables, [`Deliver within ${selectedPkg.deliveryDays} days`]),
      recommendedPackageId: selectedPkg.id,
      subtotal,
      discount,
      tax,
      total,
      timeline: str(parsed.timeline, `${selectedPkg.deliveryDays} Days from Kickoff`),
      terms: str(parsed.terms, selectedPkg.terms || '50% deposit upon contract execution, 50% upon final sign-off.'),
      isMock: false,
    };
  } catch (error) {
    return aiError(error);
  }
}
