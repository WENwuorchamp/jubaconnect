'use client';

import React, { useEffect, useState } from 'react';
import { API_BASE_URL } from '@/lib/api';

interface GoogleSignInButtonProps {
  role?: 'RESIDENT' | 'VISITOR' | 'BUSINESS_OWNER' | 'SERVICE_PROVIDER';
  intent?: 'standard' | 'admin';
  label?: string;
  dividerText?: string;
}

export function GoogleSignInButton({
  role,
  intent = 'standard',
  label = 'Continue with Google (Gmail)',
  dividerText = 'Or continue with',
}: GoogleSignInButtonProps) {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [redirecting, setRedirecting] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE_URL}/auth/google/status`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active) return;
        setEnabled(Boolean(json?.data?.enabled));
      })
      .catch(() => {
        if (active) setEnabled(null);
      });
    return () => {
      active = false;
    };
  }, []);

  const params = new URLSearchParams();
  if (role) params.set('role', role);
  if (intent === 'admin') params.set('intent', 'admin');
  const query = params.toString();
  const href = `${API_BASE_URL}/auth/google${query ? `?${query}` : ''}`;

  const isDisabled = enabled === false || redirecting;

  return (
    <div className="mt-5">
      <div className="relative flex items-center py-2">
        <div className="flex-grow border-t border-slate-200" />
        <span className="mx-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          {dividerText}
        </span>
        <div className="flex-grow border-t border-slate-200" />
      </div>

      {isDisabled && enabled === false ? (
        <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs text-amber-800">
          Google Sign-In is disabled on the backend. Add{' '}
          <code className="font-semibold">GOOGLE_CLIENT_ID</code> &amp;{' '}
          <code className="font-semibold">GOOGLE_CLIENT_SECRET</code> to{' '}
          <code className="font-semibold">backend/.env</code>.
        </div>
      ) : (
        <a
          href={href}
          onClick={() => setRedirecting(true)}
          aria-disabled={redirecting}
          className={`mt-2 flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-sm transition-colors hover:bg-slate-50 ${
            redirecting ? 'pointer-events-none opacity-70' : ''
          }`}
        >
          <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
            />
            <path
              fill="#34A853"
              d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
            />
            <path
              fill="#EA4335"
              d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
            />
          </svg>
          {redirecting ? 'Redirecting to Google...' : label}
        </a>
      )}
    </div>
  );
}
