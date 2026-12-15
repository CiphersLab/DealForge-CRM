'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { KB_CATEGORIES, KNOWLEDGE_BASE } from '@/data/knowledge-base';
import { BookOpen, Search, Clock, ArrowRight, GraduationCap, Layers } from 'lucide-react';

export const KnowledgeBaseHome: React.FC = () => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('ALL');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return KNOWLEDGE_BASE.filter((article) => {
      if (category !== 'ALL' && article.category !== category) return false;
      if (!q) return true;
      return (
        article.title.toLowerCase().includes(q) ||
        article.summary.toLowerCase().includes(q) ||
        article.category.toLowerCase().includes(q) ||
        article.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [search, category]);

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-br from-indigo-600 via-indigo-700 to-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-sm">
        <div className="flex items-start gap-4">
          <div className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
            <GraduationCap className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-2xl font-black tracking-tight">Knowledge Base &amp; User Tutorials</h2>
            <p className="text-sm text-indigo-100 mt-1 max-w-2xl leading-relaxed">
              Step-by-step guides for every NexusCRM feature. Each article explains how the feature works, then walks you through a practical tutorial. Look for the “How this works” strip at the top of every feature page for a quick overview and a direct link here.
            </p>
            <div className="flex flex-wrap gap-2 mt-4 text-[11px]">
              <span className="px-2.5 py-1 rounded-full bg-white/15 font-semibold">{KNOWLEDGE_BASE.length} tutorials</span>
              <span className="px-2.5 py-1 rounded-full bg-white/15 font-semibold">{KB_CATEGORIES.length} categories</span>
              <span className="px-2.5 py-1 rounded-full bg-white/15 font-semibold">Role-aware</span>
            </div>
          </div>
        </div>
      </div>

      {/* Search + categories */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-3 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tutorials: invoices, brands, import, stages, permissions…"
            className="w-full text-xs rounded-lg border border-slate-200 pl-9 pr-3 py-2.5 text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {['ALL', ...KB_CATEGORIES].map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                category === cat
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {cat === 'ALL' ? 'All Topics' : cat}
            </button>
          ))}
          <span className="text-[11px] text-slate-400 ml-auto">{filtered.length} result(s)</span>
        </div>
      </div>

      {/* Article cards */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
          <BookOpen className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm font-semibold text-slate-700 mt-3">No tutorials match your search</p>
          <p className="text-xs text-slate-500 mt-1">Try a different keyword or select All Topics.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((article) => (
            <div
              key={article.slug}
              className="flex flex-col bg-white rounded-2xl border border-slate-200 shadow-2xs hover:border-indigo-300 hover:shadow-sm transition-all p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100">
                  {article.category}
                </span>
                <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {article.readMinutes} min
                </span>
              </div>
              <h3 className="text-sm font-bold text-slate-900 mt-3 leading-snug">{article.title}</h3>
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed flex-1">{article.summary}</p>
              <div className="mt-3 flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-400 inline-flex items-center gap-1 truncate">
                  <Layers className="w-3 h-3 shrink-0" /> {article.roles.join(', ')}
                </span>
                <Link
                  href={`/knowledge-base/${article.slug}`}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 shrink-0"
                >
                  Tutorial <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-100 text-[11px] text-slate-400">
                {article.howItWorks.length} explainer sections · {article.tutorial.length} step-by-step tasks
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
