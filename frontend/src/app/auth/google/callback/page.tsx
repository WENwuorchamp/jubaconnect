'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { setStoredTokens } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

export default function GoogleAuthCallbackPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const [status, setStatus] = useState('Completing your Google Sign-In...');
  const [subStatus, setSubStatus] = useState('Connecting your verified Gmail session...');

  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, '');
    const params = new URLSearchParams(hash);
    const accessToken = params.get('accessToken');
    const refreshToken = params.get('refreshToken');
    const intent = params.get('intent') === 'admin' ? 'admin' : 'standard';
    const fallbackLogin = intent === 'admin' ? '/admin/login' : '/auth/login';

    if (!accessToken || !refreshToken) {
      setStatus('Missing authentication tokens.');
      setSubStatus('Redirecting back to Sign In...');
      setTimeout(
        () =>
          router.replace(
            `${fallbackLogin}?error=${encodeURIComponent('Google sign-in did not return valid session tokens.')}`
          ),
        1000
      );
      return;
    }

    setStoredTokens(accessToken, refreshToken);
    // Clean tokens from browser address bar immediately
    window.history.replaceState(null, '', '/auth/google/callback');

    refreshUser()
      .then((me) => {
        if (!me) {
          router.replace(
            `${fallbackLogin}?error=${encodeURIComponent('Could not load your profile after Google sign-in. Please try again.')}`
          );
          return;
        }
        router.replace('/dashboard');
      })
      .catch(() => {
        router.replace(
          `${fallbackLogin}?error=${encodeURIComponent('Session verification failed. Please sign in again.')}`
        );
      });
  }, [router, refreshUser]);

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 text-center">
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mx-auto mb-4 h-9 w-9 animate-spin rounded-full border-4 border-nile-200 border-t-nile-700" />
        <p className="text-sm font-bold text-slate-900">{status}</p>
        <p className="mt-2 text-xs text-slate-500">{subStatus}</p>
      </div>
    </div>
  );
}
