'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { User, Plane, Building2, Wrench, AlertCircle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { API_BASE_URL } from '@/lib/api';
import { Button } from '@/components/ui/Button';

const registerSchema = z.object({
  firstName: z.string().min(2, 'First name is required'),
  lastName: z.string().min(2, 'Last name is required'),
  email: z.string().email('Valid email address is required'),
  phone: z.string().optional(),
  password: z
    .string()
    .min(8, 'Minimum 8 characters')
    .regex(/[A-Z]/, 'Include at least 1 uppercase letter')
    .regex(/[0-9]/, 'Include at least 1 number'),
  role: z.enum(['RESIDENT', 'VISITOR', 'BUSINESS_OWNER', 'SERVICE_PROVIDER']),
  preferredLanguage: z.enum(['en', 'ar', 'juba_ar']),
  neighbourhoodName: z.string().optional(),
  nationality: z.string().optional(),
  businessName: z.string().optional(),
  profession: z.string().optional(),
});

type RegisterFormValues = z.infer<typeof registerSchema>;

const ROLE_OPTIONS = [
  {
    value: 'RESIDENT' as const,
    label: 'Juba Resident',
    desc: 'Discover services, book, order & report issues',
    icon: User,
  },
  {
    value: 'VISITOR' as const,
    label: 'Visitor / Tourist',
    desc: 'Explore Juba, airport transfers & saved stays',
    icon: Plane,
  },
  {
    value: 'BUSINESS_OWNER' as const,
    label: 'Business Owner',
    desc: 'List your hotel, restaurant, clinic or shop',
    icon: Building2,
  },
  {
    value: 'SERVICE_PROVIDER' as const,
    label: 'Service Provider',
    desc: 'Offer skills as technician, driver or tutor',
    icon: Wrench,
  },
];

function RegisterFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { register: registerUser } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);

  const initialRole = (searchParams.get('role') || 'RESIDENT') as RegisterFormValues['role'];
  const safeInitialRole = ['RESIDENT', 'VISITOR', 'BUSINESS_OWNER', 'SERVICE_PROVIDER'].includes(
    initialRole
  )
    ? initialRole
    : 'RESIDENT';

  const {
    register,
    watch,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      role: safeInitialRole,
      preferredLanguage: 'en',
    },
  });

  const selectedRole = watch('role');

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      await registerUser(values);
      router.push('/dashboard');
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Registration failed');
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-extrabold text-slate-900">Create Your JubaConnect Account</h1>
        <p className="mt-1 text-sm text-slate-600">
          Choose your role to unlock a tailored experience across Juba City.
        </p>

        {serverError && (
          <div className="mt-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-6">
          {/* Role Selection Grid */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              Account Type
            </label>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              {ROLE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = selectedRole === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setValue('role', opt.value)}
                    className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                      active
                        ? 'border-nile-600 bg-nile-50/70 ring-2 ring-nile-600/20'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        active ? 'bg-nile-700 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900">{opt.label}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{opt.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Core Identity Fields */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">First Name</label>
              <input
                {...register('firstName')}
                placeholder="e.g., Deng"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-nile-500 focus:outline-none"
              />
              {errors.firstName && (
                <p className="mt-1 text-xs text-red-600">{errors.firstName.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Last Name</label>
              <input
                {...register('lastName')}
                placeholder="e.g., Garang"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-nile-500 focus:outline-none"
              />
              {errors.lastName && (
                <p className="mt-1 text-xs text-red-600">{errors.lastName.message}</p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Email Address</label>
              <input
                type="email"
                {...register('email')}
                placeholder="you@example.com"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-nile-500 focus:outline-none"
              />
              {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Phone Number (Optional)
              </label>
              <input
                type="tel"
                {...register('phone')}
                placeholder="+211 9XX XXX XXX"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-nile-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Password</label>
              <input
                type="password"
                {...register('password')}
                placeholder="Min 8 chars, 1 uppercase, 1 number"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-nile-500 focus:outline-none"
              />
              {errors.password && (
                <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Preferred Language
              </label>
              <select
                {...register('preferredLanguage')}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-nile-500 focus:outline-none"
              >
                <option value="en">English</option>
                <option value="ar">Arabic (العربية)</option>
                <option value="juba_ar">Juba Arabic</option>
              </select>
            </div>
          </div>

          {/* Role-Specific Context Fields */}
          {selectedRole === 'BUSINESS_OWNER' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700">Business Name</label>
              <input
                {...register('businessName')}
                placeholder="e.g., Nile Horizon Hotel (Pending Verification)"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-nile-500 focus:outline-none"
              />
            </div>
          )}

          {selectedRole === 'SERVICE_PROVIDER' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Primary Trade / Profession
              </label>
              <input
                {...register('profession')}
                placeholder="e.g., Electrician, Plumber, Mechanic, Tour Guide"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-nile-500 focus:outline-none"
              />
            </div>
          )}

          {selectedRole === 'VISITOR' ? (
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Country / Nationality (Optional)
              </label>
              <input
                {...register('nationality')}
                placeholder="e.g., Kenya, Uganda, United Kingdom"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-nile-500 focus:outline-none"
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Juba Neighbourhood (Optional)
              </label>
              <input
                {...register('neighbourhoodName')}
                placeholder="e.g., Munuki, Hai Cinema, Juba Town, Tongpiny"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-nile-500 focus:outline-none"
              />
            </div>
          )}

          <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
            {isSubmitting ? 'Creating account...' : 'Create Account'}
          </Button>
        </form>

        <div className="mt-5">
          <div className="relative flex items-center py-2">
            <div className="flex-grow border-t border-slate-200" />
            <span className="mx-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Or sign up instantly with Gmail
            </span>
            <div className="flex-grow border-t border-slate-200" />
          </div>
          <a
            href={`${API_BASE_URL}/auth/google?role=${selectedRole}`}
            className="mt-2 flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-sm transition-colors hover:bg-slate-50"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
              <path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z" />
              <path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z" />
              <path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
            </svg>
            Continue with Google as {selectedRole.replace('_', ' ')}
          </a>
        </div>

        <p className="mt-6 text-center text-xs text-slate-600">
          Already have an account?{' '}
          <Link href="/auth/login" className="font-bold text-nile-700 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm text-slate-500">Loading...</div>}>
      <RegisterFormContent />
    </Suspense>
  );
}
