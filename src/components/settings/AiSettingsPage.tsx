'use client';

import React, { useState } from 'react';
import { useCRM } from '../../context/CRMContext';
import {
  Cpu,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Save,
  Key,
  Sliders,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';

export const AiSettingsPage: React.FC = () => {
  const { aiSettings, updateAISettings } = useCRM();

  const [provider, setProvider] = useState(aiSettings.provider);
  const [model, setModel] = useState(aiSettings.model);
  const [temperature, setTemperature] = useState(aiSettings.temperature);
  const [maxTokens, setMaxTokens] = useState(aiSettings.maxTokens);

  const [enableReplies, setEnableReplies] = useState(aiSettings.enableReplies);
  const [enableSummaries, setEnableSummaries] = useState(aiSettings.enableSummaries);
  const [enableTranscription, setEnableTranscription] = useState(aiSettings.enableTranscription);
  const [enableProposals, setEnableProposals] = useState(aiSettings.enableProposals);
  const [enableFollowUps, setEnableFollowUps] = useState(aiSettings.enableFollowUps);

  const [savedSuccess, setSavedSuccess] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateAISettings({
      provider,
      model,
      temperature: Number(temperature),
      maxTokens: Number(maxTokens),
      enableReplies,
      enableSummaries,
      enableTranscription,
      enableProposals,
      enableFollowUps,
    });

    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2000);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl font-black text-slate-900 tracking-tight">AI Copilot & Model Settings</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Configure backend LLM providers, model hyper-parameters, and feature flags
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Status Banner */}
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600">
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900">AI Provider Layer</h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Online & Active
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Connected model: <span className="font-mono font-bold text-indigo-600">{model}</span> via Server-side Proxy
              </p>
            </div>
          </div>

          <div className="text-right">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Secret API Key Storage
            </span>
            <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              Secured on Backend Server
            </span>
          </div>
        </div>

        {/* Model & Hyperparameters */}
        <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-2xs space-y-4">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-indigo-600" />
            <span>Model Selection & Hyperparameters</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">AI Provider Architecture</label>
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value as any)}
                className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-slate-900 bg-white"
              >
                <option value="gemini">Google Gemini AI (@google/genai)</option>
                <option value="custom">Enterprise Custom Inference Proxy</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Model Alias / Identifier</label>
              <select
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-slate-900 bg-white font-mono"
              >
                <option value="gemini-3.8-flash">gemini-3.8-flash (Recommended Fast Inference)</option>
                <option value="gemini-3.1-pro-preview">gemini-3.1-pro-preview (Complex Reasoning)</option>
                <option value="gemini-3.5-transcribe">gemini-3.5-transcribe (Audio STT)</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Temperature ({temperature})
              </label>
              <input
                type="range"
                min="0.1"
                max="1.0"
                step="0.05"
                value={temperature}
                onChange={(e) => setTemperature(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
              <span className="text-[11px] text-slate-400">Lower = deterministic, Higher = creative sales replies</span>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Max Tokens ({maxTokens})</label>
              <input
                type="number"
                value={maxTokens}
                onChange={(e) => setMaxTokens(Number(e.target.value))}
                className="w-full text-xs rounded-xl border border-slate-200 px-3 py-2 text-slate-900"
              />
            </div>
          </div>
        </div>

        {/* Feature Toggles (Section 47) */}
        <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-2xs space-y-4">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-indigo-600" />
            <span>Enabled AI Sales Modules</span>
          </h3>

          <div className="space-y-3 divide-y divide-slate-100 text-xs">
            <div className="flex items-center justify-between pt-2">
              <div>
                <p className="font-bold text-slate-900">AI Contextual Reply Generator</p>
                <p className="text-[11px] text-slate-500">Drafts personalized responses matching client country tone</p>
              </div>
              <input
                type="checkbox"
                checked={enableReplies}
                onChange={(e) => setEnableReplies(e.target.checked)}
                className="w-4 h-4 text-indigo-600 rounded"
              />
            </div>

            <div className="flex items-center justify-between pt-3">
              <div>
                <p className="font-bold text-slate-900">Lead & Conversation Summaries</p>
                <p className="text-[11px] text-slate-500">Extracts key commercial points and deal bottlenecks</p>
              </div>
              <input
                type="checkbox"
                checked={enableSummaries}
                onChange={(e) => setEnableSummaries(e.target.checked)}
                className="w-4 h-4 text-indigo-600 rounded"
              />
            </div>

            <div className="flex items-center justify-between pt-3">
              <div>
                <p className="font-bold text-slate-900">Audio Meeting Transcription & Analysis</p>
                <p className="text-[11px] text-slate-500">Processes MP3/WAV uploads and extracts client objections & requirements</p>
              </div>
              <input
                type="checkbox"
                checked={enableTranscription}
                onChange={(e) => setEnableTranscription(e.target.checked)}
                className="w-4 h-4 text-indigo-600 rounded"
              />
            </div>

            <div className="flex items-center justify-between pt-3">
              <div>
                <p className="font-bold text-slate-900">AI Commercial Proposal Generation</p>
                <p className="text-[11px] text-slate-500">Recommends package tiers and generates exportable contract deliverables</p>
              </div>
              <input
                type="checkbox"
                checked={enableProposals}
                onChange={(e) => setEnableProposals(e.target.checked)}
                className="w-4 h-4 text-indigo-600 rounded"
              />
            </div>

            <div className="flex items-center justify-between pt-3">
              <div>
                <p className="font-bold text-slate-900">Automated Follow-Up Suggestions</p>
                <p className="text-[11px] text-slate-500">Calculates optimal next touchpoint timing and drafts follow-up copy</p>
              </div>
              <input
                type="checkbox"
                checked={enableFollowUps}
                onChange={(e) => setEnableFollowUps(e.target.checked)}
                className="w-4 h-4 text-indigo-600 rounded"
              />
            </div>
          </div>
        </div>

        {/* Save Bar */}
        <div className="flex items-center justify-between pt-2">
          {savedSuccess && (
            <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4" />
              <span>AI Configuration Successfully Saved!</span>
            </span>
          )}

          <div className="ml-auto">
            <button
              type="submit"
              className="px-6 py-2.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs transition-colors cursor-pointer flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              <span>Save AI Settings</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
