'use client';

import React, { useState } from 'react';
import { useCRM } from '../../context/CRMContext';
import { audioService } from '../../services/audioService';
import { Modal } from '../common/Modal';
import {
  Mic,
  Upload,
  FileAudio,
  CheckCircle2,
  RefreshCw,
  Sparkles,
  AlertCircle,
  Clock,
  Play,
  Layers,
  Save,
} from 'lucide-react';
import { Meeting } from '../../types/crm';

export const MeetingAudioUploader: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  leadId: string;
}> = ({ isOpen, onClose, leadId }) => {
  const { leads, clients, countries, services, packages, saveMeeting, currentUser } = useCRM();

  const [file, setFile] = useState<File | null>(null);
  const [meetingTitle, setMeetingTitle] = useState('Client Discovery & Scoping Session');
  const [processingStatus, setProcessingStatus] = useState<Meeting['processingStatus'] | null>(null);
  const [progressPercent, setProgressPercent] = useState(0);
  const [completedMeeting, setCompletedMeeting] = useState<Meeting | null>(null);

  const lead = leads.find((l) => l.id === leadId);
  const client = clients.find((c) => c.id === lead?.clientId);
  const country = countries.find((co) => co.id === client?.countryId);
  const service = services.find((s) => s.id === lead?.serviceId);

  if (!isOpen || !lead || !client) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleStartProcessing = async () => {
    // If no file selected, create a dummy audio file for demonstration
    const activeFile =
      file ||
      new File(['dummy audio content buffer'], `${client.companyName.toLowerCase().replace(/\s+/g, '_')}_call.mp3`, {
        type: 'audio/mp3',
      });

    const leadContext = {
      lead,
      client,
      country,
      service,
      messages: [],
      meetings: [],
      packages,
    };

    setProcessingStatus('UPLOADING');

    const result = await audioService.processAudioFile(activeFile, leadContext, (status, pct) => {
      setProcessingStatus(status);
      setProgressPercent(pct);
    });

    const fullMeeting: Meeting = {
      id: `meet-${Date.now()}`,
      leadId: lead.id,
      userId: currentUser.id,
      meetingDate: new Date().toISOString(),
      title: meetingTitle || 'Client Discovery Session',
      durationMinutes: 30,
      audioFileName: activeFile.name,
      audioFileSize: result.audioFileSize || '15.2 MB',
      audioUrl: 'https://actions.google.com/sounds/v1/ambiences/office_working.ogg',
      transcriptText: result.transcriptText || '',
      processingStatus: 'COMPLETED',
      summary: result.summary,
      requirements: result.requirements,
      servicesRequested: result.servicesRequested,
      budget: result.budget,
      timeline: result.timeline,
      concerns: result.concerns,
      objections: result.objections,
      decisions: result.decisions,
      actionItems: result.actionItems,
      nextSteps: result.nextSteps,
      createdAt: new Date().toISOString(),
    };

    await saveMeeting(fullMeeting);
    setCompletedMeeting(fullMeeting);
  };

  const handleSaveSummaryEdit = async (newSummary: string) => {
    if (completedMeeting) {
      const updated = { ...completedMeeting, summary: newSummary };
      setCompletedMeeting(updated);
      await saveMeeting(updated);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Upload Meeting Audio & AI Transcription"
      subtitle="Analyze discovery calls, extract requirements, and generate action items"
      maxWidth="3xl"
    >
      <div className="space-y-5">
        {/* Upload Step */}
        {!processingStatus ? (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Meeting Title</label>
              <input
                type="text"
                value={meetingTitle}
                onChange={(e) => setMeetingTitle(e.target.value)}
                placeholder="e.g. Q4 Portal Scoping Call with CTO"
                className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="border-2 border-dashed border-slate-200 hover:border-indigo-400 rounded-2xl p-8 text-center transition-colors bg-slate-50/50">
              <input
                type="file"
                id="audio-upload"
                accept=".mp3,.wav,.m4a,.mp4"
                onChange={handleFileChange}
                className="hidden"
              />
              <label htmlFor="audio-upload" className="cursor-pointer block space-y-2">
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 mx-auto flex items-center justify-center shadow-xs">
                  <Mic className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    {file ? file.name : 'Click to select or drag meeting recording'}
                  </p>
                  <p className="text-[11px] text-slate-500">Supports MP3, WAV, M4A, MP4 (up to 100MB)</p>
                </div>
              </label>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-[11px] text-slate-400">
                Tip: You can start processing directly with sample audio if you don't have a file.
              </span>
              <button
                onClick={handleStartProcessing}
                className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors flex items-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>{file ? 'Upload & Process Audio' : 'Process Sample Discovery Audio'}</span>
              </button>
            </div>
          </div>
        ) : processingStatus !== 'COMPLETED' ? (
          /* Processing Progress Stage (Section 25) */
          <div className="py-12 px-6 text-center space-y-6">
            <div className="w-16 h-16 rounded-3xl bg-indigo-50 border border-indigo-100 mx-auto flex items-center justify-center text-indigo-600 shadow-md">
              <RefreshCw className="w-8 h-8 animate-spin" />
            </div>

            <div className="space-y-2">
              <h3 className="text-base font-bold text-slate-900">
                {processingStatus === 'UPLOADING' && '1/4 Uploading audio file to secure storage...'}
                {processingStatus === 'PROCESSING' && '2/4 Processing audio stream and noise reduction...'}
                {processingStatus === 'TRANSCRIBING' && '3/4 Transcribing multi-speaker conversation...'}
                {processingStatus === 'ANALYZING' && '4/4 Extracting requirements, concerns & action items...'}
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Our AI engine is identifying speaker turns, timestamps, budget commitments, and key client objections.
              </p>
            </div>

            {/* Progress Bar */}
            <div className="w-full max-w-md mx-auto space-y-1.5">
              <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                <div
                  className="h-full bg-gradient-to-r from-indigo-500 to-indigo-700 transition-all duration-300 rounded-full"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <span className="text-xs font-bold text-indigo-600">{progressPercent}% Completed</span>
            </div>
          </div>
        ) : (
          /* Completed Analysis View (Section 26) */
          <div className="space-y-4">
            <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 flex items-center justify-between text-xs text-emerald-900">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-bold">Transcription and AI Meeting Analysis Complete!</span>
              </div>
              <span className="font-semibold text-emerald-700">Saved to Timeline</span>
            </div>

            {/* Editable Executive Summary Card */}
            <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                  Meeting Summary (Editable)
                </h4>
              </div>
              <textarea
                rows={3}
                value={completedMeeting?.summary || ''}
                onChange={(e) => {
                  const value = e.target.value;
                  setCompletedMeeting((prev) => (prev ? { ...prev, summary: value } : prev));
                }}
                onBlur={(e) => void handleSaveSummaryEdit(e.target.value)}
                className="w-full text-xs font-sans text-slate-700 bg-slate-50 rounded-xl p-3 border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 leading-relaxed"
              />
            </div>

            {/* Organized Detail Cards Grid (Section 26) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {/* Requirements & Budget */}
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <h5 className="font-bold text-slate-900">Client Requirements</h5>
                <ul className="list-disc list-inside space-y-1 text-slate-600 text-[11px]">
                  {completedMeeting?.requirements?.map((req, i) => (
                    <li key={i}>{req}</li>
                  ))}
                </ul>
                <div className="pt-2 border-t border-slate-200 font-semibold text-slate-800">
                  <span>Budget Mentioned: </span>
                  <span className="text-indigo-600 font-bold">{completedMeeting?.budget}</span>
                </div>
              </div>

              {/* Action Items & Next Steps */}
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <h5 className="font-bold text-slate-900">Recommended Action Items</h5>
                <ul className="list-disc list-inside space-y-1 text-slate-600 text-[11px]">
                  {completedMeeting?.actionItems?.map((act, i) => (
                    <li key={i}>{act}</li>
                  ))}
                </ul>
                <div className="pt-2 border-t border-slate-200 font-semibold text-slate-800">
                  <span>Target Timeline: </span>
                  <span className="text-emerald-700 font-bold">{completedMeeting?.timeline}</span>
                </div>
              </div>
            </div>

            {/* Footer Buttons */}
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
              <button
                onClick={onClose}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
              >
                Done & Close
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
