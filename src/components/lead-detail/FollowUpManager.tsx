'use client';

import React, { useState } from 'react';
import { useCRM } from '../../context/CRMContext';
import { Modal } from '../common/Modal';
import { Clock, Calendar, Check, AlertCircle, CheckCircle2, Sparkles, Send } from 'lucide-react';

export const FollowUpManagerModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  leadId: string;
}> = ({ isOpen, onClose, leadId }) => {
  const { leads, clients, followUps, createFollowUp, completeFollowUp, rescheduleFollowUp, currentUser, channelSources } = useCRM();

  const channelOptions = channelSources.filter((c) => c.active && c.canBeChannel);
  const channelName = (id: string) => channelSources.find((c) => c.id === id)?.name || 'Follow-up';
  const lead = leads.find((l) => l.id === leadId);
  const client = clients.find((c) => c.id === lead?.clientId);

  const [date, setDate] = useState(new Date(Date.now() + 2 * 86400000).toISOString().split('T')[0]);
  const [time, setTime] = useState('15:00');
  const [channelId, setChannelId] = useState(channelOptions[0]?.id || '');
  const [notes, setNotes] = useState('Follow up to review proposal feedback and confirm kickoff timeline.');
  const [message, setMessage] = useState('');

  if (!isOpen || !lead) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!channelId) return;
    const scheduledAt = new Date(`${date}T${time}:00`).toISOString();

    createFollowUp({
      leadId: lead.id,
      assignedToId: currentUser.id,
      scheduledAt,
      channelId,
      notes,
      message,
    });

    onClose();
  };

  const handleApplyAISuggestion = () => {
    const twoDaysLater = new Date(Date.now() + 2 * 86400000);
    setDate(twoDaysLater.toISOString().split('T')[0]);
    setTime('15:00');
    setChannelId(channelOptions.find((c) => c.code === 'WHATSAPP')?.id || channelOptions[0]?.id || '');
    setNotes(`2-day optimal follow-up cadence for ${client?.name || 'client'} proposal review.`);
    setMessage(`Hi ${client?.name?.split(' ')[0] || 'there'}, checking in to see if you had any questions on the proposal package!`);
  };

  const leadFollowUps = followUps.filter((f) => f.leadId === leadId);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Schedule Client Follow-Up"
      subtitle={`Set automated reminders and task dates for ${client?.companyName}`}
      maxWidth="xl"
    >
      <div className="space-y-5">
        {/* Quick AI Suggestion Button */}
        <div className="p-3 bg-gradient-to-r from-purple-50 to-indigo-50 rounded-xl border border-purple-200/70 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-purple-600" />
            <span className="text-xs font-bold text-purple-950">AI Recommended Cadence:</span>
            <span className="text-xs text-purple-800">2 days at 3:00 PM via WhatsApp</span>
          </div>
          <button
            type="button"
            onClick={handleApplyAISuggestion}
            className="px-2.5 py-1 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-bold shadow-2xs transition-colors cursor-pointer"
          >
            Apply Suggestion
          </button>
        </div>

        {/* Schedule Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Follow-up Date</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Target Time</label>
              <input
                type="time"
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Follow-up Channel</label>
              <select
                value={channelId}
                onChange={(e) => setChannelId(e.target.value)}
                className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              >
                {channelOptions.length === 0 && <option value="">No channels configured</option>}
                {channelOptions.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Reminder</label>
              <select
                className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              >
                <option value="1h">1 hour before</option>
                <option value="2h">2 hours before</option>
                <option value="1d">1 day before</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Follow-up Objective / Notes</label>
            <textarea
              rows={2}
              required
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full text-xs rounded-xl border border-slate-200 p-2.5 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Prepared Message (Optional)</label>
            <textarea
              rows={2}
              placeholder="Hi Oliver, checking in on the proposal we sent over yesterday..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full text-xs rounded-xl border border-slate-200 p-2.5 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Schedule Follow-Up</span>
            </button>
          </div>
        </form>

        {/* Existing Follow-ups on Lead */}
        {leadFollowUps.length > 0 && (
          <div className="pt-3 border-t border-slate-100 space-y-2">
            <h4 className="text-xs font-bold text-slate-900">Existing Follow-Ups on this Lead</h4>
            <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
              {leadFollowUps.map((fu) => (
                <div
                  key={fu.id}
                  className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-purple-600" />
                    <div>
                      <p className="font-bold text-slate-900">
                        {channelName(fu.channelId)} • {new Date(fu.scheduledAt).toLocaleString()}
                      </p>
                      <p className="text-[11px] text-slate-500">{fu.notes}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {fu.status !== 'COMPLETED' ? (
                      <button
                        onClick={() => completeFollowUp(fu.id)}
                        className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-[11px] font-semibold cursor-pointer"
                      >
                        Complete
                      </button>
                    ) : (
                      <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded">
                        Done
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
