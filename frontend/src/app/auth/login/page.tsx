'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Compass, AlertCircle, KeyRound } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { Button } from '@/components/ui/Button';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

const DEMO_ACCOUNTS = [
  { label: 'Resident', email: 'resident@demo.jubaconnect.local' },
  { label: 'Visitor', email: 'visitor@demo.jubaconnect.local' },
  { label: 'Business Owner', email: 'business@demo.jubaconnect.local' },
  { label: 'Provider', email: 'provider@demo.jubaconnect.local' },
  { label: 'Admin', email: 'admin@demo.jubaconnect.local' },
];

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    const oauthErr = searchParams.get('error');
    if (oauthErr) setServerError(oauthErr);
  }, [searchParams]);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      await login(values.email, values.password);
      router.push('/dashboard');
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Unable to sign in');
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-12rem)] max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-nile-700 text-white">
            <Compass className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">Sign in to JubaConnect</h1>
            <p className="text-xs text-slate-500">Access your smart-city account &amp; dashboard</p>
          </div>
        </div>

        {serverError && (
          <div className="mt-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Email Address</label>
            <input
              type="email"
              {...register('email')}
              placeholder="you@example.com"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-nile-500 focus:outline-none focus:ring-2 focus:ring-nile-500/20"
            />
            {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700">Password</label>
              <Link
                href="/auth/forgot-password"
                className="text-xs font-semibold text-nile-700 hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <input
              type="password"
              {...register('password')}
              placeholder="••••••••"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-nile-500 focus:outline-none focus:ring-2 focus:ring-nile-500/20"
            />
            {errors.password && (
              <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
            )}
          </div>

          <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
            {isSubmitting ? 'Signing in...' : 'Sign In'}
          </Button>
        </form>

        {/* Continue with Google (Gmail OAuth 2.0) */}
        <GoogleSignInButton label="Continue with Google (Gmail)" dividerText="Or continue with" />

        {/* Local Dev Seeded Account Helper (Hidden automatically in production!) */}
        {process.env.NEXT_PUBLIC_SHOW_DEMO_HELPERS !== 'false' &&
          process.env.NODE_ENV !== 'production' && (
            <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <KeyRound className="h-3.5 w-3.5" /> Seeded Local Demo Accounts
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Password for all demo accounts: <code className="font-semibold">JubaConnect123!</code>
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.label}
                    type="button"
                    onClick={() => {
                      setValue('email', acc.email);
                      setValue('password', 'JubaConnect123!');
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-nile-400 hover:text-nile-700"
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>
          )}

        <p className="mt-6 text-center text-xs text-slate-600">
          New to JubaConnect?{' '}
          <Link href="/auth/register" className="font-bold text-nile-700 hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm text-slate-500">Loading Sign In...</div>}>
      <LoginContent />
    </Suspense>
  );
}
