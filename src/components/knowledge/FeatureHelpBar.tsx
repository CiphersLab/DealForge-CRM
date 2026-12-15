'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useCRM } from '@/context/CRMContext';
import { FEATURE_HELP_MAP, getKBArticle } from '@/data/knowledge-base';
import { BookOpen, ChevronDown, ChevronUp, ArrowRight, Lightbulb } from 'lucide-react';

/**
 * Contextual "How it works" strip displayed on every feature page.
 * It links to the detailed tutorial in the Knowledge Base and offers a
 * quick inline explanation without leaving the current page.
 */
export const FeatureHelpBar: React.FC = () => {
  const { currentView } = useCRM();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [currentView]);

  const slug = FEATURE_HELP_MAP[currentView];
  const article = slug ? getKBArticle(slug) : undefined;
  if (!article) return null;

  return (
    <div className="mb-4 rounded-xl border border-indigo-100 bg-indigo-50/50 text-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-2.5">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className="flex items-center gap-2 text-left text-slate-700 hover:text-indigo-800 cursor-pointer min-w-0"
          aria-expanded={open}
        >
          <BookOpen className="w-4 h-4 text-indigo-600 shrink-0" />
          <span className="truncate">
            <span className="font-bold text-slate-900">How this works:</span>{' '}
            <span className="text-slate-600">{article.summary}</span>
          </span>
          {open ? <ChevronUp className="w-3.5 h-3.5 shrink-0 text-slate-400" /> : <ChevronDown className="w-3.5 h-3.5 shrink-0 text-slate-400" />}
        </button>
        <Link
          href={`/knowledge-base/${article.slug}`}
          className="inline-flex items-center gap-1 font-bold text-indigo-700 hover:text-indigo-900 whitespace-nowrap shrink-0 self-end sm:self-auto"
        >
          <span>Open step-by-step tutorial</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {open && (
        <div className="px-4 pb-4 pt-1 border-t border-indigo-100/80 space-y-2.5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {article.howItWorks.map((section) => (
              <div key={section.heading} className="p-2.5 rounded-lg bg-white/80 border border-indigo-100">
                <p className="font-bold text-slate-900">{section.heading}</p>
                <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">{section.body}</p>
              </div>
            ))}
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-slate-500 flex items-center gap-1.5">
              <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
              {article.tutorial.length} guided steps · {article.readMinutes} min read · {article.roles.join(', ')}
            </span>
            <Link
              href={`/knowledge-base/${article.slug}`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-700 w-fit"
            >
              Start tutorial <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};
