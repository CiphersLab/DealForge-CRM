'use client';

import React from 'react';
import { SessionProvider } from 'next-auth/react';
import { BASE_PATH } from '@/lib/base-path';

/**
 * Keeps next-auth/react's client helpers (signIn/signOut) pointed at the
 * sub-path where the Auth.js route handler is mounted.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider basePath={`${BASE_PATH}/api/auth`} refetchOnWindowFocus={false} refetchInterval={0}>
      {children}
    </SessionProvider>
  );
}
