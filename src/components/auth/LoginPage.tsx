'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { Avatar } from '../common/Avatar';
import type { Role } from '@/types/crm';
import { ShieldCheck, ArrowRight, Lock, Mail, AlertCircle } from 'lucide-react';

export interface DemoPersona {
  id: string;
  name: string;
  email: string;
  role: Role;
  avatar?: string | null;
}

export const LoginPage: React.FC<{
  demoUsers?: DemoPersona[];
  demoMode?: boolean;
  defaultEmail?: string;
  defaultPassword?: string;
}> = ({ demoUsers = [], demoMode = false, defaultEmail = '', defaultPassword = '' }) => {
  const router = useRouter();
  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState(defaultPassword);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);

  const finishLogin = (result: { error?: string } | undefined) => {
    if (!result || result.error) {
      setError('Invalid email or password, or this account is inactive.');
      setPending(null);
      return;
    }
    router.replace('/dashboard');
    router.refresh();
  };

  const handleStandardLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setPending('form');
    try {
      const result = await signIn('credentials', {
        email,
        password,
        redirect: false,
      });
      finishLogin(result ?? undefined);
    } catch {
      setError('Unable to reach the sign-in service. Please try again.');
      setPending(null);
    }
  };

  const handleQuickDemoLogin = async (persona: DemoPersona) => {
    setError(null);
    setPending(persona.id);
    try {
      const result = await signIn('credentials', {
        email: persona.email,
        password: defaultPassword || 'password123',
        redirect: false,
      });
      finishLogin(result ?? undefined);
    } catch {
      setError('Unable to reach the sign-in service. Please try again.');
      setPending(null);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-950 to-indigo-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="p-8 pb-6 bg-slate-50 border-b border-slate-100 text-center">
          <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center mx-auto mb-3 shadow-lg shadow-indigo-600/30">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-black text-slate-900 tracking-tight">NexusCRM Enterprise</h2>
          <p className="text-xs text-slate-500 mt-1">AI Sales CRM &amp; Lead Management System</p>
        </div>

        <div className="p-8 space-y-6">
          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {demoMode && demoUsers.length > 0 && (
            <>
              {/* Quick Demo Personas 1-Click Login */}
              <div className="space-y-2.5">
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider text-center">
                  Demo Personas (Instant Access)
                </p>

                <div className="space-y-2">
                  {demoUsers.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      disabled={pending !== null}
                      onClick={() => handleQuickDemoLogin(u)}
                      className="w-full p-2.5 rounded-xl border border-slate-200 hover:border-indigo-500 hover:bg-indigo-50/50 transition-all flex items-center justify-between group cursor-pointer text-left disabled:opacity-60"
                    >
                      <div className="flex items-center gap-2.5">
                        <Avatar name={u.name} avatarUrl={u.avatar || undefined} size="sm" />
                        <div>
                          <p className="text-xs font-bold text-slate-900 group-hover:text-indigo-600">
                            {u.name}
                          </p>
                          <p className="text-[10px] text-slate-400">{u.email}</p>
                        </div>
                      </div>

                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          u.role === 'ADMIN'
                            ? 'bg-indigo-100 text-indigo-800'
                            : u.role === 'FINANCE'
                              ? 'bg-amber-100 text-amber-800'
                              : u.role === 'MANAGER'
                                ? 'bg-purple-100 text-purple-800'
                                : u.role === 'VIEWER'
                                  ? 'bg-slate-100 text-slate-700'
                                  : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {pending === u.id ? 'Signing in…' : u.role}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative flex items-center justify-center">
                <div className="border-t border-slate-200 w-full" />
                <span className="bg-white px-3 text-[10px] uppercase font-bold text-slate-400 absolute">
                  Or Sign In
                </span>
              </div>
            </>
          )}

          {/* Form */}
          <form onSubmit={handleStandardLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full text-xs rounded-xl border border-slate-200 pl-9 pr-3 py-2.5 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full text-xs rounded-xl border border-slate-200 pl-9 pr-3 py-2.5 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={pending !== null}
              className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-xl text-xs font-bold shadow-md shadow-indigo-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{pending === 'form' ? 'Signing In…' : 'Sign In to CRM'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
