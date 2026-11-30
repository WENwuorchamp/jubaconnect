'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { setStoredTokens } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

export default function GoogleAuthCallbackPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const [status, setStatus] = useState('Completing your Google Sign-In...');

  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, '');
    const params = new URLSearchParams(hash);
    const accessToken = params.get('accessToken');
    const refreshToken = params.get('refreshToken');

    if (!accessToken || !refreshToken) {
      setStatus('Missing authentication tokens. Redirecting to Sign In...');
      setTimeout(() => router.replace('/auth/login'), 1200);
      return;
    }

    setStoredTokens(accessToken, refreshToken);
    // Clean tokens from browser address bar immediately
    window.history.replaceState(null, '', '/auth/google/callback');

    refreshUser()
      .then(() => router.replace('/dashboard'))
      .catch(() => router.replace('/auth/login'));
  }, [router, refreshUser]);

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 text-center">
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <p className="text-sm font-bold text-slate-900">{status}</p>
        <p className="mt-2 text-xs text-slate-500">Connecting your JubaConnect session...</p>
      </div>
    </div>
  );
}
