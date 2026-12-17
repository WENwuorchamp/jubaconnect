'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { User, Plane, Building2, Wrench, AlertCircle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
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

  useEffect(() => {
    const oauthErr = searchParams.get('error');
    if (oauthErr) setServerError(oauthErr);
  }, [searchParams]);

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

        <GoogleSignInButton
          role={selectedRole}
          dividerText="Or sign up instantly with Gmail"
          label={`Continue with Google as ${selectedRole.replace('_', ' ')}`}
        />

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
