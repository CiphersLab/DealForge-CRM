'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { KBArticle, KNOWLEDGE_BASE } from '@/data/knowledge-base';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  Lightbulb,
  Users,
  ListChecks,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';

export const KnowledgeBaseArticle: React.FC<{ article: KBArticle }> = ({ article }) => {
  const storageKey = `nexuscrm_kb_progress_${article.slug}`;
  const [doneSteps, setDoneSteps] = useState<number[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setDoneSteps(parsed.filter((n) => typeof n === 'number'));
      }
    } catch {
      // ignore corrupt storage
    }
    setLoaded(true);
  }, [storageKey]);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(doneSteps));
    } catch {
      // ignore storage failures
    }
  }, [doneSteps, loaded, storageKey]);

  const toggleStep = (index: number) => {
    setDoneSteps((prev) => (prev.includes(index) ? prev.filter((n) => n !== index) : [...prev, index]));
  };

  const related = useMemo(
    () =>
      KNOWLEDGE_BASE.filter((a) => a.slug !== article.slug && a.category === article.category).slice(0, 3),
    [article.slug, article.category]
  );

  const progress = article.tutorial.length
    ? Math.round((doneSteps.filter((n) => n < article.tutorial.length).length / article.tutorial.length) * 100)
    : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/knowledge-base"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-700"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Knowledge Base
        </Link>
        <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100">
          {article.category}
        </span>
      </div>

      {/* Hero */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-6">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-2xl font-black text-slate-900 tracking-tight">{article.title}</h2>
            <p className="text-sm text-slate-600 mt-1.5 leading-relaxed max-w-3xl">{article.summary}</p>
            <div className="flex flex-wrap items-center gap-3 mt-3 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {article.readMinutes} min read</span>
              <span className="inline-flex items-center gap-1"><Users className="w-3.5 h-3.5" /> {article.roles.join(', ')}</span>
              <span className="inline-flex items-center gap-1"><ListChecks className="w-3.5 h-3.5" /> {article.tutorial.length} tutorial steps</span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Main content */}
        <div className="xl:col-span-2 space-y-6">
          {/* How it works */}
          <div id="how-it-works" className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">How it works</h3>
            <div className="space-y-4">
              {article.howItWorks.map((section, index) => (
                <div key={section.heading} className="flex gap-3">
                  <span className="w-6 h-6 rounded-lg bg-slate-900 text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {index + 1}
                  </span>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">{section.heading}</h4>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{section.body}</p>
                    {section.bullets && (
                      <ul className="mt-1.5 space-y-1 text-xs text-slate-600 list-disc list-inside">
                        {section.bullets.map((b) => (
                          <li key={b}>{b}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Tutorial */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">Step-by-step tutorial</h3>
                <p className="text-xs text-slate-500 mt-0.5">Follow the steps in order. Tick each step as you complete it — progress is saved in this browser.</p>
              </div>
              <button
                onClick={() => setDoneSteps([])}
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer self-start sm:self-auto"
                title="Reset tutorial progress"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset progress
              </button>
            </div>

            {/* Progress */}
            <div>
              <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1.5">
                <span>{doneSteps.length} of {article.tutorial.length} steps completed</span>
                <span className="font-bold text-indigo-700">{progress}%</span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div className="h-full bg-indigo-600 rounded-full transition-all" style={{ width: `${progress}%` }} />
              </div>
            </div>

            <ol className="space-y-2.5">
              {article.tutorial.map((step, index) => {
                const done = doneSteps.includes(index);
                return (
                  <li
                    key={step.title}
                    className={`p-3.5 rounded-xl border transition-colors ${
                      done ? 'bg-emerald-50/60 border-emerald-200' : 'bg-slate-50/60 border-slate-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleStep(index)}
                      className="w-full flex items-start gap-3 text-left cursor-pointer"
                      aria-pressed={done}
                    >
                      {done ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="w-5 h-5 text-slate-300 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Step {index + 1}</span>
                          <h4 className={`text-sm font-bold ${done ? 'text-emerald-800 line-through' : 'text-slate-900'}`}>
                            {step.title}
                          </h4>
                        </div>
                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">{step.detail}</p>
                        {step.tip && (
                          <p className="mt-1.5 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 inline-flex items-start gap-1.5">
                            <Lightbulb className="w-3.5 h-3.5 shrink-0 mt-0.5" /> {step.tip}
                          </p>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ol>

            {progress === 100 && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" /> Tutorial complete — nice work! Explore a related guide or try the feature yourself.
              </div>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {article.tips && article.tips.length > 0 && (
            <div className="bg-amber-50/70 rounded-2xl border border-amber-200 p-5">
              <h3 className="text-sm font-bold text-amber-950 flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-amber-600" /> Tips & good to know
              </h3>
              <ul className="mt-3 space-y-2 text-xs text-amber-900 leading-relaxed list-disc list-inside">
                {article.tips.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5">
            <h3 className="text-sm font-bold text-slate-900">In this guide</h3>
            <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
              <li><a href="#how-it-works" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="text-indigo-600 hover:underline">How it works</a></li>
              <li className="font-semibold text-slate-700">Step-by-step tutorial ({article.tutorial.length} steps)</li>
            </ul>
            <div className="mt-3 pt-3 border-t border-slate-100 text-[11px] text-slate-400">
              Roles covered: {article.roles.join(', ')}
            </div>
          </div>

          {related.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5">
              <h3 className="text-sm font-bold text-slate-900">Related tutorials</h3>
              <div className="mt-3 space-y-2">
                {related.map((a) => (
                  <Link
                    key={a.slug}
                    href={`/knowledge-base/${a.slug}`}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-100 hover:bg-slate-50 text-xs font-semibold text-slate-700"
                  >
                    <span className="truncate">{a.title}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </Link>
                ))}
              </div>
            </div>
          )}

          <Link
            href="/knowledge-base"
            className="flex items-center justify-center gap-1.5 w-full px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
          >
            <BookOpen className="w-3.5 h-3.5" /> Browse all tutorials
          </Link>
        </div>
      </div>
    </div>
  );
};
