'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Plane,
  MapPin,
  ShieldAlert,
  Building2,
  Car,
  HeartPulse,
  UtensilsCrossed,
  Compass,
  Plus,
  CheckCircle2,
  Trash2,
  Globe,
  Banknote,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { ServiceListing, SupportedLanguage } from '@/types';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

interface ItineraryItem {
  id: string;
  day: string;
  title: string;
  done: boolean;
}

const ITINERARY_KEY = 'jc_visitor_itinerary';

const WELCOME_COPY: Record<SupportedLanguage, { title: string; subtitle: string }> = {
  en: {
    title: 'Welcome to Juba, South Sudan',
    subtitle:
      'Your step-by-step visitor guide to navigating Juba safely — airport transfers, stays, hospitals, restaurants, tour guides, and your personal trip planner.',
  },
  ar: {
    title: 'مرحباً بكم في جوبا، جنوب السودان',
    subtitle:
      'دليلك الشامل كزائر للتنقل في جوبا بأمان — توصيل المطار، الفنادق، المستشفيات، المطاعم، المرشدين السياحيين وخطة رحلتك اليومية.',
  },
  juba_ar: {
    title: 'Marhaba fi Juba, South Sudan!',
    subtitle:
      'Dalil bita zair fi Juba — taxi min matar, hotel, mustashfa, matam, wa khita bita yom yom fi makan wahid.',
  },
};

export default function VisitorOnboardingPage() {
  const { language, setLanguage } = useAuth();
  const [stays, setStays] = useState<ServiceListing[]>([]);
  const [tourism, setTourism] = useState<ServiceListing[]>([]);
  const [dining, setDining] = useState<ServiceListing[]>([]);

  // Personal Daily Activity / Trip Planner (works with or without registration!)
  const [itinerary, setItinerary] = useState<ItineraryItem[]>([]);
  const [newDay, setNewDay] = useState('Day 1');
  const [newPlace, setNewPlace] = useState('');

  useEffect(() => {
    try {
      const saved = localStorage.getItem(ITINERARY_KEY);
      if (saved) setItinerary(JSON.parse(saved));
    } catch {
      // ignore
    }

    Promise.all([
      apiFetch<{ items: ServiceListing[] }>('/directory/services?category=accommodation-housing&limit=4').catch(() => ({ items: [] })),
      apiFetch<{ items: ServiceListing[] }>('/directory/services?category=tourism-travel&limit=4').catch(() => ({ items: [] })),
      apiFetch<{ items: ServiceListing[] }>('/directory/services?category=restaurants-food-delivery&limit=4').catch(() => ({ items: [] })),
    ]).then(([s, t, d]) => {
      setStays(s.items || []);
      setTourism(t.items || []);
      setDining(d.items || []);
    });
  }, []);

  const persistItinerary = (next: ItineraryItem[]) => {
    setItinerary(next);
    try {
      localStorage.setItem(ITINERARY_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const addPlanItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlace.trim()) return;
    persistItinerary([
      ...itinerary,
      { id: `${Date.now()}`, day: newDay, title: newPlace.trim(), done: false },
    ]);
    setNewPlace('');
  };

  const toggleDone = (id: string) => {
    persistItinerary(itinerary.map((item) => (item.id === id ? { ...item, done: !item.done } : item)));
  };

  const removeItem = (id: string) => {
    persistItinerary(itinerary.filter((item) => item.id !== id));
  };

  const copy = WELCOME_COPY[language] || WELCOME_COPY.en;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Visitor Hero Banner */}
      <section className="rounded-3xl bg-nile-900 p-8 text-juba-surface shadow-lg">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-savanna-600/25 px-3 py-1 text-xs font-bold text-savanna-100">
              <Plane className="h-3.5 w-3.5 text-savanna-400" />
              Juba Visitor &amp; Tourist Hub
            </span>
            <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-white">
              {copy.title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-nile-100">{copy.subtitle}</p>
          </div>

          <div className="flex flex-col gap-2 rounded-2xl border border-nile-700 bg-nile-800/80 p-4">
            <span className="flex items-center gap-1.5 text-xs font-bold text-savanna-100">
              <Globe className="h-4 w-4 text-savanna-400" /> Preferred Language
            </span>
            <div className="flex gap-1.5">
              {(
                [
                  { code: 'en', label: 'English' },
                  { code: 'ar', label: 'العربية' },
                  { code: 'juba_ar', label: 'Juba AR' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLanguage(opt.code)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                    language === opt.code
                      ? 'bg-savanna-600 text-white'
                      : 'bg-nile-900 text-nile-100 hover:bg-nile-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Essential Arrival Shortcuts */}
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Link
            href="/transport"
            className="flex items-center gap-3 rounded-2xl border border-nile-700 bg-nile-800/70 p-4 transition hover:bg-nile-700"
          >
            <Car className="h-5 w-5 text-savanna-400" />
            <div>
              <p className="text-xs font-bold text-white">Airport Transfer</p>
              <p className="text-[11px] text-nile-200">Book Juba Airport pickup</p>
            </div>
          </Link>
          <Link
            href="/accommodation"
            className="flex items-center gap-3 rounded-2xl border border-nile-700 bg-nile-800/70 p-4 transition hover:bg-nile-700"
          >
            <Building2 className="h-5 w-5 text-savanna-400" />
            <div>
              <p className="text-xs font-bold text-white">Hotels &amp; Stays</p>
              <p className="text-[11px] text-nile-200">Verified rooms &amp; apartments</p>
            </div>
          </Link>
          <Link
            href="/healthcare"
            className="flex items-center gap-3 rounded-2xl border border-nile-700 bg-nile-800/70 p-4 transition hover:bg-nile-700"
          >
            <HeartPulse className="h-5 w-5 text-savanna-400" />
            <div>
              <p className="text-xs font-bold text-white">Hospitals &amp; Clinics</p>
              <p className="text-[11px] text-nile-200">Pharmacies &amp; doctors</p>
            </div>
          </Link>
          <Link
            href="/map"
            className="flex items-center gap-3 rounded-2xl border border-nile-700 bg-nile-800/70 p-4 transition hover:bg-nile-700"
          >
            <MapPin className="h-5 w-5 text-savanna-400" />
            <div>
              <p className="text-xs font-bold text-white">Interactive Juba Map</p>
              <p className="text-[11px] text-nile-200">ATMs, fuel, hotels &amp; police</p>
            </div>
          </Link>
          <Link
            href="/emergency"
            className="flex items-center gap-3 rounded-2xl border border-emergency-600/60 bg-emergency-600/20 p-4 transition hover:bg-emergency-600/35"
          >
            <ShieldAlert className="h-5 w-5 text-red-300" />
            <div>
              <p className="text-xs font-bold text-white">Emergency Centre</p>
              <p className="text-[11px] text-red-100">Police, medical &amp; safety</p>
            </div>
          </Link>
        </div>
      </section>

      {/* Practical Juba Navigation Tips + Daily Itinerary Planner */}
      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        {/* Navigating Juba Tips */}
        <div className="space-y-4 rounded-3xl border border-juba-border bg-juba-surface p-6 shadow-sm">
          <h2 className="font-display text-lg font-extrabold text-juba-ink">
            How to Navigate Juba
          </h2>
          <div className="space-y-3 text-xs leading-relaxed text-slate-700">
            <div className="rounded-2xl bg-white p-3.5 border border-juba-border/60">
              <p className="flex items-center gap-1.5 font-bold text-nile-800">
                <Banknote className="h-4 w-4 text-savanna-600" /> Currency (SSP &amp; USD)
              </p>
              <p className="mt-1">
                Both South Sudanese Pounds (SSP) and clean USD notes (2013+) are widely used at
                hotels and major shops. Carry small SSP notes for taxis and markets.
              </p>
            </div>
            <div className="rounded-2xl bg-white p-3.5 border border-juba-border/60">
              <p className="flex items-center gap-1.5 font-bold text-nile-800">
                <Compass className="h-4 w-4 text-savanna-600" /> Key Juba Districts
              </p>
              <p className="mt-1">
                <strong>Juba Town</strong> (commercial &amp; ministries),{' '}
                <strong>Hai Cinema &amp; Hai Malakal</strong> (hotels &amp; NGOs),{' '}
                <strong>Tongpiny / Airport Area</strong> (transfers), and{' '}
                <strong>Konyo Konyo</strong> (main trade market).
              </p>
            </div>
            <div className="rounded-2xl bg-white p-3.5 border border-juba-border/60">
              <p className="flex items-center gap-1.5 font-bold text-nile-800">
                <ShieldAlert className="h-4 w-4 text-emergency-600" /> Visitor Safety
              </p>
              <p className="mt-1">
                Book verified providers with the JubaConnect Verified badge, confirm fares upfront,
                and keep the Emergency Centre pinned in your browser.
              </p>
            </div>
          </div>
          <Link
            href="/auth/register?role=VISITOR"
            className="block rounded-xl bg-nile-800 px-4 py-2.5 text-center text-xs font-bold text-white hover:bg-nile-700"
          >
            Register Free Visitor Account (Save Favourites &amp; Book)
          </Link>
        </div>

        {/* Daily Juba Trip & Saved Places Planner */}
        <div className="rounded-3xl border border-juba-border bg-juba-surface p-6 shadow-sm lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-extrabold text-juba-ink">
                Daily Juba Activity &amp; Trip Planner
              </h2>
              <p className="text-xs text-slate-600">
                Plan your daily visits around Juba — saved automatically on your device.
              </p>
            </div>
            <Badge variant="nile">{itinerary.length} Planned</Badge>
          </div>

          <form onSubmit={addPlanItem} className="mt-4 flex flex-wrap gap-2">
            <select
              value={newDay}
              onChange={(e) => setNewDay(e.target.value)}
              className="rounded-xl border border-juba-border bg-white px-3 py-2 text-xs font-semibold"
            >
              <option>Day 1</option>
              <option>Day 2</option>
              <option>Day 3</option>
              <option>Day 4</option>
              <option>Day 5</option>
            </select>
            <input
              required
              value={newPlace}
              onChange={(e) => setNewPlace(e.target.value)}
              placeholder="e.g. Airport transfer to hotel, White Nile riverside dinner, Juba University visit..."
              className="flex-1 min-w-[200px] rounded-xl border border-juba-border bg-white px-3.5 py-2 text-sm"
            />
            <Button type="submit" size="sm">
              <Plus className="mr-1 h-4 w-4" /> Add Plan
            </Button>
          </form>

          <div className="mt-4 space-y-2">
            {itinerary.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-juba-border bg-white/70 p-6 text-center text-xs text-slate-500">
                Your trip planner is empty. Add places you plan to visit in Juba above!
              </div>
            ) : (
              itinerary.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-xl border border-juba-border/70 bg-white px-4 py-3"
                >
                  <button
                    type="button"
                    onClick={() => toggleDone(item.id)}
                    className="flex items-center gap-2.5 text-left"
                  >
                    <CheckCircle2
                      className={`h-4 w-4 shrink-0 ${
                        item.done ? 'text-emerald-600' : 'text-slate-300'
                      }`}
                    />
                    <span className="rounded-md bg-nile-50 px-2 py-0.5 text-[10px] font-bold text-nile-800">
                      {item.day}
                    </span>
                    <span
                      className={`text-sm font-medium ${
                        item.done ? 'line-through text-slate-400' : 'text-juba-ink'
                      }`}
                    >
                      {item.title}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    className="text-slate-400 hover:text-red-600"
                    aria-label="Remove item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Live Discover Sections for Visitors */}
      <div className="mt-8 grid gap-6 md:grid-cols-3">
        {[
          { title: 'Accommodation & Stays', icon: Building2, href: '/accommodation', items: stays },
          { title: 'Tour Guides & Travel', icon: Compass, href: '/explore?category=tourism-travel', items: tourism },
          { title: 'Juba Dining & Restaurants', icon: UtensilsCrossed, href: '/food', items: dining },
        ].map((group) => {
          const Icon = group.icon;
          return (
            <section
              key={group.title}
              className="rounded-3xl border border-juba-border bg-juba-surface p-6 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 font-display text-base font-extrabold text-juba-ink">
                  <Icon className="h-4 w-4 text-savanna-600" /> {group.title}
                </h3>
                <Link href={group.href} className="text-xs font-bold text-nile-700 hover:underline">
                  View all →
                </Link>
              </div>
              <div className="mt-4 space-y-2.5">
                {group.items.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No published listings yet. Check back or browse all categories.
                  </p>
                ) : (
                  group.items.map((svc) => (
                    <Link
                      key={svc.id}
                      href={`/services/${svc.slug}`}
                      className="block rounded-2xl border border-juba-border/70 bg-white p-3 transition hover:border-nile-500"
                    >
                      <p className="text-sm font-bold text-juba-ink">{svc.title}</p>
                      <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">{svc.summary}</p>
                    </Link>
                  ))
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
