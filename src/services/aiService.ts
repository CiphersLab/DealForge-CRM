import { Lead, Client, Country, ServiceType, Message, Meeting, Package } from '../types/crm';
import { withBasePath } from '@/lib/base-path';

export interface LeadAIContext {
  lead: Lead;
  client: Client;
  country?: Country;
  service?: ServiceType;
  messages: Message[];
  meetings: Meeting[];
  packages: Package[];
  customTone?: string;
  userPrompt?: string;
}

export interface GeneratedReplyResult {
  reply: string;
  tone: string;
  keyPointsCovered: string[];
  suggestedFollowUpDate?: string;
  isMock: boolean;
}

export interface MeetingAnalysisResult {
  summary: string;
  requirements: string[];
  servicesRequested: string[];
  budget: string;
  timeline: string;
  concerns: string[];
  objections: string[];
  decisions: string[];
  actionItems: string[];
  nextSteps: string[];
  isMock: boolean;
}

export interface FollowUpSuggestionResult {
  suggestedDaysFromNow: number;
  suggestedTime: string;
  channel: string;
  channelId?: string;
  message: string;
  rationale: string;
  isMock: boolean;
}

export interface ProposalDraftResult {
  title: string;
  projectOverview: string;
  requirements: string[];
  scope: string[];
  deliverables: string[];
  recommendedPackageId: string;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  timeline: string;
  terms: string;
  isMock: boolean;
}

class AIServiceProvider {
  /**
   * Helper to call backend server API if available, else fallback cleanly
   */
  private async callBackendAI<T>(endpoint: string, payload: unknown): Promise<T | null> {
    try {
      const res = await fetch(withBasePath(`/api/ai/${endpoint}`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = await res.json();
        return data as T;
      }
    } catch {
      // Backend route unreachable or in pure static mode
    }
    return null;
  }

  /**
   * 1. Generate Contextual Reply
   */
  async generateReply(
    context: LeadAIContext,
    tone: 'Professional' | 'Friendly' | 'Short' | 'Detailed' | 'Follow-up' | 'Negotiation' | 'Closing' = 'Professional'
  ): Promise<GeneratedReplyResult> {
    const backendResult = await this.callBackendAI<GeneratedReplyResult>('reply', { leadId: context.lead.id, tone });
    if (backendResult) return backendResult;

    // Deterministic lead-grounded & country-tailored fallback
    const { client, lead, country, service, messages } = context;
    const lastClientMessage = [...messages].reverse().find((m) => m.senderType === 'CLIENT')?.message || '';
    const countryName = country?.name || 'International';
    const clientName = client.name.split(' ')[0] || 'there';
    const serviceName = service?.name || 'Project';

    let greeting = `Dear ${client.name},`;
    let signoff = 'Best regards,\nSales Advisory Team';

    const countryCode = country?.code;
    const countryTone = country?.tone;

    if (countryTone === 'Polite' || countryCode === 'GB') {
      greeting = `Good day ${client.name},`;
      signoff = 'Warm regards,\nAhmed & The Project Team';
    } else if (countryTone === 'Direct' || countryCode === 'US') {
      greeting = `Hi ${clientName},`;
      signoff = 'Best,\nDealForge Sales Team';
    } else if (countryCode === 'JP') {
      greeting = `Dear Mr./Ms. ${client.name},`;
      signoff = 'Sincerely with respect,\nDealForge Client Solutions';
    } else if (countryCode === 'AE' || countryTone === 'Formal') {
      greeting = `Dear ${client.name}, greetings.`;
      signoff = 'With highest esteem,\nDealForge Strategic Accounts';
    }

    let body = '';
    const points: string[] = [];

    switch (tone) {
      case 'Short':
        body = `${greeting}\n\nThank you for reaching out regarding the ${serviceName} for ${client.companyName}. We have reviewed your target requirements and confirm full technical availability. Let's lock in a 15-minute alignment call tomorrow.\n\n${signoff}`;
        points.push('Rapid confirmation of scope', 'Brief call request');
        break;

      case 'Negotiation':
        body = `${greeting}\n\nThank you for reviewing our proposal for ${client.companyName}. Regarding your comments on budget and milestone pacing: we can optimize the sprint breakdown to deliver the core MVP in Phase 1 ($${Math.round(
          lead.expectedValue * 0.7
        ).toLocaleString()}), deferring secondary integrations to Phase 2. This secures your target timeline without compromising quality.\n\nWould this phased allocation work with your board?\n\n${signoff}`;
        points.push('Phased milestone restructuring', 'Budget preservation', 'Timeline commitment');
        break;

      case 'Closing':
        body = `${greeting}\n\nWe have incorporated all requested adjustments into the master agreement for ${serviceName}. Our engineering team is reserved to kick off discovery next Monday upon contract execution.\n\nI have attached the finalized agreement and invoice schedule. Please let us know if you need any adjustments before signing.\n\n${signoff}`;
        points.push('Scope finalization', 'Kickoff reservation', 'Signature call to action');
        break;

      case 'Follow-up':
        body = `${greeting}\n\nI wanted to briefly follow up on our discussion regarding ${serviceName} for ${client.companyName}. We recently deployed a similar portal with real-time tracking, and I would love to share those performance benchmarks with you.\n\nDo you have 10 minutes open this Thursday at 3:00 PM ${client.timezone || 'local time'}?\n\n${signoff}`;
        points.push('Gentle touchpoint', 'Relevant benchmark sharing', 'Proposed time slot');
        break;

      case 'Detailed':
      case 'Professional':
      default:
        body = `${greeting}\n\nThank you for your update regarding ${client.companyName}'s ${serviceName} initiative. Based on your note ("${
          lastClientMessage.slice(0, 80) || 'project specifications'
        }..."), we have mapped out the core architecture.\n\nKey Highlights for ${countryName} compliance:\n• Modern scalable architecture tailored to ${client.timezone || 'your timezone'}\n• 2-phase release schedule ensuring early beta validation\n• Full compliance with local ${country?.code === 'GB' ? 'GDPR & UK data privacy' : 'data encryption standards'}\n\nI have prepared our package recommendations. Would you prefer a brief walkthrough via video call or should I send the PDF proposal over WhatsApp?\n\n${signoff}`;
        points.push('Acknowledged latest communication', 'Localized compliance focus', 'Offered clear next steps');
        break;
    }

    return {
      reply: body,
      tone: `${tone} (${country?.tone || 'Professional'} Style for ${countryName})`,
      keyPointsCovered: points,
      suggestedFollowUpDate: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
      isMock: true,
    };
  }

  /**
   * 2. Summarize Lead & Conversation History
   */
  async summarizeConversation(context: LeadAIContext): Promise<{ summary: string; keyTakeaways: string[]; isMock: boolean }> {
    const backendResult = await this.callBackendAI<{ summary: string; keyTakeaways: string[]; isMock: boolean }>('summarize', { leadId: context.lead.id });
    if (backendResult) return backendResult;

    const { client, lead, service, messages, meetings } = context;
    const msgCount = messages.length;
    const meetingCount = meetings.length;

    const summary = `${client.name} from ${client.companyName} (${client.city}, ${client.countryId.replace('country-', '').toUpperCase()}) is actively engaged regarding ${service?.name || 'services'}. Over ${msgCount} recorded messages and ${meetingCount} meeting(s), the client stressed launch timing, modular permissions, and seamless mobile responsiveness. Expected contract value is estimated at $${lead.expectedValue.toLocaleString()} ${lead.currency}. Current pipeline status is ${lead.statusId.replace('stat-', '').toUpperCase()}.`;

    const keyTakeaways = [
      `Client Priority: ${lead.priority} tier requirement`,
      `Service Target: ${service?.name || 'Custom Solution'}`,
      `Timeline: Target beta launch within current quarter`,
      `Commercials: Budget expectation ~$${lead.expectedValue.toLocaleString()}`,
    ];

    return { summary, keyTakeaways, isMock: true };
  }

  /**
   * 3. Analyze Meeting & Audio Transcript
   */
  async analyzeMeeting(context: LeadAIContext, transcript: string): Promise<MeetingAnalysisResult> {
    const backendResult = await this.callBackendAI<MeetingAnalysisResult>('analyze-meeting', { leadId: context.lead.id, transcript });
    if (backendResult) return backendResult;

    const { client, lead, service } = context;

    return {
      summary: `In-depth discovery session conducted with ${client.name} representing ${client.companyName}. The client detailed workflow bottlenecks and highlighted their requirement for a modernized ${service?.name || 'system'}. Team agreed on a phased MVP milestone approach with late Q4 beta release.`,
      requirements: [
        'Secure multi-role access control with granular permissions',
        'Real-time status updates and client self-service interface',
        'Automated billing engine and exportable reporting summaries',
        'Mobile-friendly responsive UI for on-the-go oversight',
      ],
      servicesRequested: [service?.name || 'Web Application', 'UI/UX Design System'],
      budget: `$${Math.round(lead.expectedValue * 0.9).toLocaleString()} - $${Math.round(lead.expectedValue * 1.15).toLocaleString()} ${lead.currency}`,
      timeline: '30 - 45 days (Phased Sprint Schedule)',
      concerns: ['Legacy database migration accuracy', 'Team adoption speed and post-launch technical support'],
      objections: ['Will the core MVP include payment integration out of the box?'],
      decisions: ['Agreed to split development into Phase 1 (MVP) and Phase 2 (Advanced integrations).'],
      actionItems: [
        `Deliver customized formal proposal to ${client.name}`,
        'Prepare database schema transition documentation',
        'Schedule proposal walkthrough review call',
      ],
      nextSteps: [
        'Salesperson transmits Proposal to client',
        'Confirm kickoff deposit upon contract execution',
      ],
      isMock: true,
    };
  }

  /**
   * 4. Suggest Next Follow-up
   */
  async suggestFollowUp(context: LeadAIContext): Promise<FollowUpSuggestionResult> {
    const backendResult = await this.callBackendAI<FollowUpSuggestionResult>('suggest-followup', { leadId: context.lead.id });
    if (backendResult) return backendResult;

    const { client, lead, service } = context;
    const countryTone = context.country?.tone || 'Professional';

    return {
      suggestedDaysFromNow: 2,
      suggestedTime: '15:00',
      channel: 'WhatsApp',
      message: `Hi ${client.name}, following up on our recent ${service?.name || 'project'} discussion. Have you and the ${client.companyName} team had a chance to review the proposal? Happy to answer any technical questions!`,
      rationale: `Based on ${countryTone} communication cadence and client's last hit date, a 48-hour follow-up maximizes engagement without applying undue pressure.`,
      isMock: true,
    };
  }

  /**
   * 5. Recommend Packages based on Lead
   */
  async recommendPackages(context: LeadAIContext): Promise<{
    recommendedPackageId: string;
    rationale: string;
    suggestedCustomizations: string[];
    isMock: boolean;
  }> {
    const { lead, packages } = context;
    const val = lead.expectedValue;

    let match = packages.find((p) => p.tier === 'PROFESSIONAL') || packages[0];
    if (val >= 15000) {
      match = packages.find((p) => p.tier === 'ENTERPRISE') || match;
    } else if (val < 5000) {
      match = packages.find((p) => p.tier === 'BASIC') || match;
    }

    return {
      recommendedPackageId: match.id,
      rationale: `Client's expected budget ($${lead.expectedValue.toLocaleString()}) and operational scale align best with the "${match.name}" (${match.tier}) tier.`,
      suggestedCustomizations: [
        'Include dedicated staging environment for weekly client demos',
        'Add 30-day extended post-launch SLA guarantee',
        'Provide custom admin training video walkthrough',
      ],
      isMock: true,
    };
  }

  /**
   * 6. Generate AI Proposal
   */
  async generateProposal(context: LeadAIContext, packageId?: string): Promise<ProposalDraftResult> {
    const backendResult = await this.callBackendAI<ProposalDraftResult>('proposal', { leadId: context.lead.id, packageId });
    if (backendResult) return backendResult;

    const { client, lead, service, packages } = context;
    const selectedPkg = packages.find((p) => p.id === packageId) || packages.find((p) => p.tier === 'PROFESSIONAL') || packages[0];

    const subtotal = selectedPkg ? selectedPkg.price : lead.expectedValue;
    const discount = Math.round(subtotal * 0.05);
    const tax = Math.round((subtotal - discount) * 0.1);
    const total = subtotal - discount + tax;

    return {
      title: `${client.companyName} - ${service?.name || 'Digital Solution'} Implementation Proposal`,
      projectOverview: `DealForge is pleased to submit this comprehensive proposal to ${client.companyName}. Our goal is to architect, develop, and deploy a state-of-the-art ${service?.name || 'web platform'} designed to elevate user engagement, eliminate operational bottlenecks, and support robust enterprise growth.`,
      requirements: [
        `Architectural discovery and database schema modeling for ${client.companyName}`,
        'High-converting responsive UI/UX system optimized for desktop and mobile',
        'Secure role-based authentication and client self-service portal',
        'Automated workflows, reporting analytics, and enterprise data encryption',
      ],
      scope: [
        'Phase 1: Discovery, Technical Blueprint, and Interactive Wireframing',
        'Phase 2: Frontend & Backend Development with Core Database Persistence',
        'Phase 3: Integration of Billing, Webhooks, and Automated Notifications',
        'Phase 4: Quality Assurance, Security Audit, and Staging Acceptance Testing',
        'Phase 5: Cloud Deployment, Domain/SSL Configuration, and Go-Live Handover',
      ],
      deliverables: [
        'Production-grade cloud-hosted web platform with 99.9% uptime architecture',
        'Full intellectual property rights & clean, modular TypeScript codebase',
        'Executive admin dashboard with real-time operational metrics',
        `${selectedPkg ? selectedPkg.deliveryDays : 30}-day delivery schedule with sprint reviews`,
        'Comprehensive user documentation and recorded admin training sessions',
      ],
      recommendedPackageId: selectedPkg?.id || packageId || '',
      subtotal,
      discount,
      tax,
      total,
      timeline: `${selectedPkg?.deliveryDays || 30} Days from Kickoff`,
      terms: selectedPkg?.terms || '50% deposit upon contract execution, 50% upon final production sign-off.',
      isMock: true,
    };
  }

  /**
   * 7. Free-form AI Sales Assistant Q&A
   */
  async askAiAssistant(context: LeadAIContext, question: string): Promise<{ answer: string; isMock: boolean }> {
    const backendResult = await this.callBackendAI<{ answer: string; isMock: boolean }>('chat', { leadId: context.lead.id, question });
    if (backendResult) return backendResult;

    const { client, lead, service, country, messages, meetings } = context;
    const qLower = question.toLowerCase();

    if (qLower.includes('budget') || qLower.includes('price') || qLower.includes('cost')) {
      return {
        answer: `Client ${client.name} (${client.companyName}) has an estimated budget/expected value of $${lead.expectedValue.toLocaleString()} ${lead.currency}. In recent discussions, they requested tiered options between starter and enterprise tiers.`,
        isMock: true,
      };
    }

    if (qLower.includes('objection') || qLower.includes('concern')) {
      return {
        answer: `Key client concerns for ${client.companyName}:
1. Data migration reliability from their existing legacy systems.
2. Mobile responsiveness and tablet usability for remote team members.
3. Turnaround deadline before their Q4 fiscal milestone.
Recommended response: Reassure them of our automated schema migration scripts and include a live mobile prototype review in the next sprint.`,
        isMock: true,
      };
    }

    if (qLower.includes('requirement') || qLower.includes('ask for') || qLower.includes('want')) {
      return {
        answer: `${client.name} requested:
• A modern ${service?.name || 'application'} with customer self-service portal
• Role-based access control (Admin, Finance, Client)
• Automated billing / invoice exports
• Phased delivery targeting launch within ~30 days.`,
        isMock: true,
      };
    }

    if (qLower.includes('reply') || qLower.includes('what should i say') || qLower.includes('message')) {
      return {
        answer: `Recommended reply strategy for ${country?.name || 'this client'} (${country?.tone || 'Professional'} tone):
"Hi ${client.name.split(' ')[0]}, thank you for the update! We have outlined the phased timeline and reserved engineering capacity for late November. I will send over the customized proposal package shortly for your review."`,
        isMock: true,
      };
    }

    return {
      answer: `Based on lead ${lead.leadNumber} for ${client.companyName}: The lead is currently in "${lead.statusId.replace('stat-', '').toUpperCase()}" status with ${lead.priority} priority. Communication history shows ${messages.length} messages and ${meetings.length} recorded discovery meetings. The client is focused on ${service?.name || 'digital transformation'} with an expected contract size of $${lead.expectedValue.toLocaleString()} ${lead.currency}.`,
      isMock: true,
    };
  }
}

export const aiService = new AIServiceProvider();
