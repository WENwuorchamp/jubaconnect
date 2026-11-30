'use client';

import React from 'react';
import Link from 'next/link';
import { X, Plane, ShieldAlert, Building2, MapPin, Banknote, Globe } from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface VisitorGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function VisitorGuideModal({ open, onClose }: VisitorGuideModalProps) {
  if (!open) return null;

  const tips = [
    {
      icon: Plane,
      title: 'Arriving at Juba International Airport (JUB)',
      desc: 'Book verified airport transfers or pre-arranged hotel shuttles from the Transport module before stepping outside arrivals.',
      href: '/explore?category=transportation-mobility',
    },
    {
      icon: Building2,
      title: 'Where to Stay in Juba',
      desc: 'Explore accommodations across Juba Town, Hai Cinema, Tongpiny, Hai Malakal, and near the White Nile corridor.',
      href: '/explore?category=accommodation-housing',
    },
    {
      icon: Banknote,
      title: 'Currency & Payments',
      desc: 'South Sudanese Pound (SSP) and USD are commonly used depending on the vendor. JubaConnect supports cash, bank transfer, and configurable mobile-money providers.',
      href: '/explore?category=banking-financial-services',
    },
    {
      icon: ShieldAlert,
      title: 'Emergency & Healthcare Access',
      desc: 'Locate hospitals, pharmacies, and administrator-verified emergency contacts anytime via the red Emergency button in the header.',
      href: '/emergency',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-savanna-50 px-3 py-1 text-xs font-semibold text-savanna-700">
              <Globe className="h-3.5 w-3.5" />
              First Time in Juba?
            </span>
            <h2 className="mt-2 text-2xl font-bold text-slate-900">
              Welcome to Juba City Visitor Guide
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Browse public city services without an account, or create a free Visitor profile to
              save places you plan to visit and track bookings.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close visitor guide"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {tips.map((tip) => {
            const Icon = tip.icon;
            return (
              <Link
                key={tip.title}
                href={tip.href}
                onClick={onClose}
                className="group rounded-xl border border-slate-200 p-4 transition-all hover:border-nile-300 hover:bg-nile-50/40"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-nile-100 text-nile-700">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-3 text-sm font-bold text-slate-900 group-hover:text-nile-700">
                  {tip.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{tip.desc}</p>
              </Link>
            );
          })}
        </div>

        <div className="mt-6 flex flex-col items-center justify-between gap-3 rounded-xl bg-slate-50 p-4 sm:flex-row">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <MapPin className="h-4 w-4 text-nile-700" />
            <span>Need help planning a 3-day itinerary in Juba?</span>
          </div>
          <div className="flex gap-2">
            <Link href="/auth/register?role=VISITOR" onClick={onClose}>
              <Button size="sm">Create Visitor Account</Button>
            </Link>
            <Button variant="outline" size="sm" onClick={onClose}>
              Browse as Guest
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
