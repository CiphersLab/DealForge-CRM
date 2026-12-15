import { Meeting } from '../types/crm';
import { aiService, LeadAIContext } from './aiService';

export const audioService = {
  /**
   * Simulates full transcription pipeline with realistic stage updates
   */
  async processAudioFile(
    file: File,
    leadContext: LeadAIContext,
    onProgress: (status: Meeting['processingStatus'], progressPercent: number) => void
  ): Promise<Partial<Meeting>> {
    // 1. Uploading
    onProgress('UPLOADING', 20);
    await new Promise((r) => setTimeout(r, 600));

    // 2. Processing Audio Waveform
    onProgress('PROCESSING', 45);
    await new Promise((r) => setTimeout(r, 700));

    // 3. Speech-to-text Transcribing
    onProgress('TRANSCRIBING', 75);
    await new Promise((r) => setTimeout(r, 900));

    // Create realistic transcript based on lead context
    const { client, service, lead } = leadContext;
    const clientFirstName = client.name.split(' ')[0];
    const serviceName = service?.name || 'software solution';

    const transcriptText = `Speaker 1 (Sales): Thank you for joining today's meeting, ${clientFirstName}. We are eager to walk through ${client.companyName}'s goals for the ${serviceName}.

Speaker 2 (${clientFirstName}): Thanks for taking the time. Our biggest bottleneck right now is speed and automation. Our current workflows require manual data entry across three legacy tools. We need a modern, integrated web platform where our clients can track milestones in real time.

Speaker 1 (Sales): That aligns directly with our core strengths. Regarding technical requirements, are you planning on mobile app access or is responsive web sufficient for the initial launch?

Speaker 2 (${clientFirstName}): Responsive web is great for launch, but we do need native mobile notifications eventually. Crucially, we have a budget ceiling of approximately $${lead.expectedValue.toLocaleString()} and need Phase 1 delivered in roughly 30 to 45 days.

Speaker 1 (Sales): Perfect. Our team can deliver a phased release meeting your budget and deadline. I'll assemble a detailed proposal and send it over for your executive team to review.

Speaker 2 (${clientFirstName}): Excellent. Looking forward to reviewing the proposal.`;

    // 4. AI Analysis of Transcript
    onProgress('ANALYZING', 90);
    const analysis = await aiService.analyzeMeeting(leadContext, transcriptText);

    // 5. Complete
    onProgress('COMPLETED', 100);

    return {
      audioFileName: file.name,
      audioFileSize: `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
      transcriptText,
      processingStatus: 'COMPLETED',
      summary: analysis.summary,
      requirements: analysis.requirements,
      servicesRequested: analysis.servicesRequested,
      budget: analysis.budget,
      timeline: analysis.timeline,
      concerns: analysis.concerns,
      objections: analysis.objections,
      decisions: analysis.decisions,
      actionItems: analysis.actionItems,
      nextSteps: analysis.nextSteps,
    };
  },
};
