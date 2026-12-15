'use client';

import React, { useState } from 'react';
import { useCRM } from '../../context/CRMContext';
import { aiService, LeadAIContext } from '../../services/aiService';
import {
  Sparkles,
  Send,
  Copy,
  Check,
  RefreshCw,
  MessageSquare,
  FileText,
  Clock,
  Package,
  Layers,
  HelpCircle,
  ArrowRight,
} from 'lucide-react';

export const AiSalesAssistant: React.FC<{
  leadId: string;
  onInsertToComposer: (text: string) => void;
  onOpenProposalWithDraft?: (draft: any) => void;
}> = ({ leadId, onInsertToComposer, onOpenProposalWithDraft }) => {
  const { leads, clients, countries, services, messages, meetings, packages, aiSettings } = useCRM();

  const [loading, setLoading] = useState(false);
  const [selectedTone, setSelectedTone] = useState<
    'Professional' | 'Friendly' | 'Short' | 'Detailed' | 'Follow-up' | 'Negotiation' | 'Closing'
  >('Professional');
  const [generatedOutput, setGeneratedOutput] = useState<string>('');
  const [outputTitle, setOutputTitle] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [customQuestion, setCustomQuestion] = useState('');

  const lead = leads.find((l) => l.id === leadId);
  const client = clients.find((c) => c.id === lead?.clientId);
  const country = countries.find((co) => co.id === client?.countryId);
  const service = services.find((s) => s.id === lead?.serviceId);

  if (!lead || !client) return null;

  const buildContext = (): LeadAIContext => ({
    lead,
    client,
    country,
    service,
    messages: messages.filter((m) => m.leadId === leadId),
    meetings: meetings.filter((m) => m.leadId === leadId),
    packages,
  });

  const handleGenerateReply = async (tone = selectedTone) => {
    setLoading(true);
    try {
      const res = await aiService.generateReply(buildContext(), tone);
      setGeneratedOutput(res.reply);
      setOutputTitle(`Suggested Reply (${res.tone})`);
    } finally {
      setLoading(false);
    }
  };

  const handleSummarize = async () => {
    setLoading(true);
    try {
      const res = await aiService.summarizeConversation(buildContext());
      const bullets = res.keyTakeaways.map((t) => `• ${t}`).join('\n');
      setGeneratedOutput(`${res.summary}\n\nStrategic Takeaways:\n${bullets}`);
      setOutputTitle('Executive Lead Summary');
    } finally {
      setLoading(false);
    }
  };

  const handleSuggestFollowUp = async () => {
    setLoading(true);
    try {
      const res = await aiService.suggestFollowUp(buildContext());
      setGeneratedOutput(
        `Recommended Timing: ${res.suggestedDaysFromNow} days after last touchpoint (${res.suggestedTime})\nChannel: ${res.channel}\n\nSuggested Message:\n"${res.message}"\n\nStrategic Rationale:\n${res.rationale}`
      );
      setOutputTitle('Follow-Up Recommendation');
    } finally {
      setLoading(false);
    }
  };

  const handleExtractRequirements = async () => {
    setLoading(true);
    try {
      const res = await aiService.analyzeMeeting(buildContext(), '');
      const reqList = res.requirements.map((r) => `✓ ${r}`).join('\n');
      const actionList = res.actionItems.map((a) => `→ ${a}`).join('\n');
      setGeneratedOutput(`Extracted Requirements:\n${reqList}\n\nAction Items:\n${actionList}`);
      setOutputTitle('Discovery & Requirements');
    } finally {
      setLoading(false);
    }
  };

  const handleSuggestPackages = async () => {
    setLoading(true);
    try {
      const res = await aiService.recommendPackages(buildContext());
      const matchedPkg = packages.find((p) => p.id === res.recommendedPackageId);
      setGeneratedOutput(
        `Recommended Tier: ${matchedPkg?.name} (${matchedPkg?.tier})\nPrice: $${matchedPkg?.price.toLocaleString()} ${matchedPkg?.currency}\nDelivery: ${matchedPkg?.deliveryDays} Days\n\nAI Rationale:\n${res.rationale}\n\nSuggested Add-ons:\n${res.suggestedCustomizations.map((c) => `• ${c}`).join('\n')}`
      );
      setOutputTitle(`Package Recommendation: ${matchedPkg?.name}`);
    } finally {
      setLoading(false);
    }
  };

  const handleAskQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customQuestion.trim()) return;

    setLoading(true);
    try {
      const res = await aiService.askAiAssistant(buildContext(), customQuestion.trim());
      setGeneratedOutput(res.answer);
      setOutputTitle(`Q: "${customQuestion}"`);
      setCustomQuestion('');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(generatedOutput);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs p-5 space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <span>Sales Intelligence Copilot</span>
              <span className="text-[10px] font-mono text-slate-400 font-normal">
                {aiSettings.model}
              </span>
            </h3>
            <p className="text-xs text-slate-500">
              Context-aware assistant grounded in client history and regional buyer expectations
            </p>
          </div>
        </div>

        {country && (
          <div className="flex items-center gap-1.5 text-xs text-slate-500 self-start sm:self-auto bg-slate-50 px-2.5 py-1 rounded-md border border-slate-200/60">
            <span>{country.flag}</span>
            <span>Target tone: <strong>{country.tone}</strong></span>
          </div>
        )}
      </div>

      {/* Quick Action Chips */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={handleSummarize}
          disabled={loading}
          className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 hover:text-slate-900 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
          <span>Summarize Deal</span>
        </button>

        <button
          onClick={() => handleGenerateReply()}
          disabled={loading}
          className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 hover:text-slate-900 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <MessageSquare className="w-3.5 h-3.5 text-indigo-600" />
          <span>Generate Reply</span>
        </button>

        <button
          onClick={handleSuggestFollowUp}
          disabled={loading}
          className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 hover:text-slate-900 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Clock className="w-3.5 h-3.5 text-indigo-600" />
          <span>Follow-up Timing</span>
        </button>

        <button
          onClick={handleExtractRequirements}
          disabled={loading}
          className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 hover:text-slate-900 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Layers className="w-3.5 h-3.5 text-indigo-600" />
          <span>Extract Scope</span>
        </button>

        <button
          onClick={handleSuggestPackages}
          disabled={loading}
          className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 hover:text-slate-900 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Package className="w-3.5 h-3.5 text-indigo-600" />
          <span>Suggest Packages</span>
        </button>
      </div>

      {/* Reply Tone Selector */}
      <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
        <span className="text-slate-400 font-medium">Tone Preset:</span>
        <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg overflow-x-auto max-w-full">
          {(['Professional', 'Friendly', 'Short', 'Detailed', 'Negotiation', 'Closing'] as const).map(
            (tone) => (
              <button
                key={tone}
                onClick={() => {
                  setSelectedTone(tone);
                  handleGenerateReply(tone);
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  selectedTone === tone
                    ? 'bg-white text-slate-900 shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tone}
              </button>
            )
          )}
        </div>
      </div>

      {/* Free-form Prompt Input */}
      <form onSubmit={handleAskQuestion} className="flex gap-2">
        <input
          type="text"
          placeholder="Ask copilot: e.g. 'Draft objection handling for price', 'What did client say about timeline?'"
          value={customQuestion}
          onChange={(e) => setCustomQuestion(e.target.value)}
          className="flex-1 text-xs rounded-lg border border-slate-200 px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:border-slate-400"
        />
        <button
          type="submit"
          disabled={loading || !customQuestion.trim()}
          className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          {loading ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Send className="w-3.5 h-3.5" />
          )}
          <span>Ask</span>
        </button>
      </form>

      {/* Output Display Card */}
      {loading && (
        <div className="p-6 bg-slate-50/70 rounded-xl border border-slate-200/80 text-center space-y-2">
          <RefreshCw className="w-5 h-5 text-indigo-600 animate-spin mx-auto" />
          <p className="text-xs font-medium text-slate-600">Analyzing deal context and formulating recommendation...</p>
        </div>
      )}

      {!loading && generatedOutput && (
        <div className="bg-slate-50/70 rounded-xl border border-slate-200/90 p-4 space-y-3 animate-in fade-in duration-100">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200/70">
            <span className="text-xs font-bold text-slate-900">{outputTitle}</span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={handleCopy}
                className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-md transition-colors flex items-center gap-1 cursor-pointer"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>

              <button
                onClick={() => onInsertToComposer(generatedOutput)}
                className="px-2.5 py-1 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors flex items-center gap-1 cursor-pointer"
              >
                <ArrowRight className="w-3 h-3" />
                <span>Use in Composer</span>
              </button>
            </div>
          </div>

          <pre className="text-xs text-slate-800 whitespace-pre-wrap font-sans leading-relaxed">
            {generatedOutput}
          </pre>
        </div>
      )}
    </div>
  );
};
