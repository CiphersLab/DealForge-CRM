'use client';

import React, { useState } from 'react';
import { useCRM } from '../../context/CRMContext';
import { Send, Sparkles, MessageSquare } from 'lucide-react';

export const MessageComposer: React.FC<{
  leadId: string;
  initialMessage?: string;
  onMessageSent?: () => void;
  onOpenCopilot?: () => void;
}> = ({ leadId, initialMessage = '', onMessageSent, onOpenCopilot }) => {
  const { sendMessage, clients, leads, countries, channelSources } = useCRM();

  const channelOptions = channelSources.filter((c) => c.active && c.canBeChannel);
  const [messageText, setMessageText] = useState(initialMessage);
  const [channelId, setChannelId] = useState(channelOptions[0]?.id || '');
  const [senderType, setSenderType] = useState<'SALES' | 'CLIENT' | 'AI'>('SALES');

  const lead = leads.find((l) => l.id === leadId);
  const client = clients.find((c) => c.id === lead?.clientId);
  const country = countries.find((co) => co.id === client?.countryId);

  // Sync if initialMessage changes externally
  React.useEffect(() => {
    if (initialMessage) {
      setMessageText(initialMessage);
    }
  }, [initialMessage]);

  React.useEffect(() => {
    if (channelOptions.length && !channelOptions.some((c) => c.id === channelId)) {
      setChannelId(channelOptions[0].id);
    }
  }, [channelOptions, channelId]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageText.trim()) return;
    if (!channelId) return;

    const sent = await sendMessage(
      leadId,
      messageText.trim(),
      channelId,
      senderType,
      senderType === 'AI',
      `${country?.tone || 'Professional'} (${country?.name || 'Standard'})`
    );
    if (!sent) return;

    setMessageText('');
    setSenderType('SALES');
    if (onMessageSent) onMessageSent();
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs p-4 space-y-3">
      {/* Channel & Log As Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
        {/* Channel Selector (dynamic catalog) */}
        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-400 font-medium">Channel:</span>
          <select
            value={channelId}
            onChange={(e) => setChannelId(e.target.value)}
            disabled={channelOptions.length === 0}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800 disabled:opacity-60"
          >
            {channelOptions.length === 0 && <option value="">No channels configured</option>}
            {channelOptions.map((ch) => (
              <option key={ch.id} value={ch.id}>
                {ch.name}
              </option>
            ))}
          </select>
        </div>

        {/* Sender Type Toggle */}
        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-400 font-medium">Log as:</span>
          <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-lg">
            <button
              type="button"
              onClick={() => setSenderType('SALES')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                senderType === 'SALES' ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sales Rep
            </button>
            <button
              type="button"
              onClick={() => setSenderType('CLIENT')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                senderType === 'CLIENT' ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Client (Inbound)
            </button>
          </div>
        </div>
      </div>

      {/* Textarea Form */}
      <form onSubmit={handleSend} className="space-y-3">
        <textarea
          rows={3}
          value={messageText}
          onChange={(e) => setMessageText(e.target.value)}
          placeholder={`Type message or response to ${client?.name || 'client'}...`}
          className="w-full text-xs sm:text-sm rounded-lg border border-slate-200 p-3 text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:border-slate-400 focus:ring-1 focus:ring-slate-400 transition-all resize-y"
        />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
          {country ? (
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <span>{country.flag}</span>
              <span className="truncate">Tone recommendation: <strong className="font-semibold text-slate-700">{country.tone}</strong></span>
            </div>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2 self-end sm:self-auto">
            {onOpenCopilot && (
              <button
                type="button"
                onClick={onOpenCopilot}
                className="px-3 py-1.5 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                <span>AI Assist</span>
              </button>
            )}

            <button
              type="submit"
              disabled={!messageText.trim()}
              className="px-4 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Log Message</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
