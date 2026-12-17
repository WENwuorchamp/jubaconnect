'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ShieldCheck, AlertCircle, Lock, ArrowLeft } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { Button } from '@/components/ui/Button';

const adminLoginSchema = z.object({
  email: z.string().email('Enter your administrator email address'),
  password: z.string().min(1, 'Administrator password is required'),
});

type AdminLoginFormValues = z.infer<typeof adminLoginSchema>;

function AdminLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading, login, logout } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    const oauthErr = searchParams.get('error');
    if (oauthErr) setServerError(oauthErr);
  }, [searchParams]);

  useEffect(() => {
    if (!loading && user && (user.primaryRole === 'ADMIN' || user.roles?.includes('ADMIN'))) {
      router.replace('/dashboard');
    }
  }, [user, loading, router]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AdminLoginFormValues>({
    resolver: zodResolver(adminLoginSchema),
  });

  const onSubmit = async (values: AdminLoginFormValues) => {
    setServerError(null);
    try {
      const signedInUser = await login(values.email, values.password);
      const isAdmin =
        signedInUser.primaryRole === 'ADMIN' || signedInUser.roles?.includes('ADMIN');

      if (!isAdmin) {
        await logout();
        setServerError(
          'Access denied: This account does not have Administrator privileges. Promote it with "npm run admin:setup" or sign in with an Admin account.'
        );
        return;
      }

      router.push('/dashboard');
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Unable to sign in');
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-12rem)] max-w-md flex-col justify-center px-4 py-12">
      <div className="overflow-hidden rounded-3xl border border-nile-200 bg-white shadow-lg">
        {/* Authoritative Nile Teal Admin Header */}
        <div className="bg-nile-900 px-8 py-6 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-savanna-500 text-nile-900 shadow-sm">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <span className="inline-block rounded-full bg-savanna-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-savanna-400">
                Restricted Access
              </span>
              <h1 className="mt-0.5 text-xl font-extrabold tracking-tight">
                JubaConnect Admin Portal
              </h1>
            </div>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-nile-200">
            Sign in with an authorized Administrator account to verify businesses, manage
            categories, publish emergency hotlines, and monitor Juba City analytics.
          </p>
        </div>

        <div className="p-8">
          {serverError && (
            <div className="mb-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{serverError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Administrator Email
              </label>
              <input
                type="email"
                {...register('email')}
                placeholder="admin@jubaconnect.ss"
                autoComplete="username"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-nile-600 focus:outline-none focus:ring-2 focus:ring-nile-500/20"
              />
              {errors.email && (
                <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-700">Password</label>
                <Link
                  href="/auth/forgot-password"
                  className="text-xs font-semibold text-nile-700 hover:underline"
                >
                  Reset password
                </Link>
              </div>
              <input
                type="password"
                {...register('password')}
                placeholder="••••••••••••"
                autoComplete="current-password"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-nile-600 focus:outline-none focus:ring-2 focus:ring-nile-500/20"
              />
              {errors.password && (
                <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
              )}
            </div>

            <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
              <Lock className="mr-2 h-4 w-4" />
              {isSubmitting ? 'Verifying Administrator...' : 'Sign In to Admin Control Center'}
            </Button>
          </form>

          {/* Admin Google Sign-In (enforces ADMIN role server-side before issuing session) */}
          <GoogleSignInButton
            intent="admin"
            dividerText="Or Admin Gmail"
            label="Continue with Authorized Admin Gmail"
          />

          <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
            <Link href="/auth/login" className="inline-flex items-center gap-1 font-semibold text-nile-700 hover:underline">
              <ArrowLeft className="h-3.5 w-3.5" /> Standard User Login
            </Link>
            <span>RBAC Protected</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm text-slate-500">Loading Admin Portal...</div>}>
      <AdminLoginContent />
    </Suspense>
  );
}
