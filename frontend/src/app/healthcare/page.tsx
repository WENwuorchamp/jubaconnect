'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { HeartPulse, Search, ShieldAlert, MapPin, CalendarCheck, Star } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { ServiceListing } from '@/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

const HEALTH_SUBFILTERS = [
  { label: 'All Healthcare', query: '' },
  { label: 'Hospitals', query: 'hospital' },
  { label: 'Clinics', query: 'clinic' },
  { label: 'Pharmacies', query: 'pharmacy' },
  { label: 'Doctors & Labs', query: 'doctor' },
];

export default function HealthcareDirectoryPage() {
  const [services, setServices] = useState<ServiceListing[]>([]);
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const loadHealthcare = async (q = search || activeFilter) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ category: 'healthcare-medical', limit: '30' });
      if (q) params.set('q', q);
      const res = await apiFetch<{ items: ServiceListing[] }>(
        `/directory/services?${params.toString()}`
      );
      setServices(res.items || []);
    } catch {
      setServices([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHealthcare(activeFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFilter]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <section className="rounded-3xl bg-nile-900 p-8 text-white shadow-lg">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-200">
              <HeartPulse className="h-3.5 w-3.5" /> Module 9 – Juba Healthcare Directory
            </span>
            <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight">
              Hospitals, Clinics, Pharmacies &amp; Doctors in Juba
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-nile-100">
              Discover verified medical providers, locate nearby pharmacies on the Juba City Map,
              and book medical appointments online.
            </p>
          </div>

          <Link
            href="/emergency"
            className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-emergency-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-emergency-700"
          >
            <ShieldAlert className="h-5 w-5" />
            Emergency Ambulance &amp; Contacts
          </Link>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadHealthcare(search);
          }}
          className="mt-6 flex flex-wrap gap-2"
        >
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search hospital, clinic, pharmacy, dentist, lab..."
              className="w-full rounded-xl bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900"
            />
          </div>
          <Button type="submit">Search Healthcare</Button>
          <Link
            href="/map?category=healthcare-medical"
            className="inline-flex items-center gap-1.5 rounded-xl border border-nile-600 bg-nile-800 px-4 py-2.5 text-xs font-bold text-white hover:bg-nile-700"
          >
            <MapPin className="h-4 w-4 text-savanna-400" /> View on Map
          </Link>
        </form>
      </section>

      {/* Filter Pills */}
      <div className="mt-6 flex flex-wrap gap-2">
        {HEALTH_SUBFILTERS.map((f) => (
          <button
            key={f.label}
            type="button"
            onClick={() => {
              setSearch('');
              setActiveFilter(f.query);
            }}
            className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
              activeFilter === f.query
                ? 'bg-nile-800 text-white'
                : 'border border-juba-border bg-juba-surface text-juba-ink hover:bg-white'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Healthcare Listings */}
      <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {loading ? (
          <p className="text-sm text-slate-600">Loading Juba healthcare providers...</p>
        ) : services.length === 0 ? (
          <div className="rounded-3xl border border-juba-border bg-juba-surface p-8 text-center md:col-span-3">
            <p className="text-sm font-bold text-juba-ink">
              No healthcare providers matched your filter yet.
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Clinics, hospitals, and pharmacies can register via the{' '}
              <Link href="/provider" className="font-bold text-nile-700 underline">
                Provider &amp; Business Studio
              </Link>
              .
            </p>
          </div>
        ) : (
          services.map((svc) => (
            <div
              key={svc.id}
              className="flex flex-col justify-between rounded-3xl border border-juba-border bg-juba-surface p-6 shadow-sm"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <Badge variant={svc.isOpenNow ? 'success' : 'default'}>
                    {svc.isOpenNow ? 'Open Now' : 'Check Hours'}
                  </Badge>
                  {svc.isDemo && <Badge variant="demo">DEMO</Badge>}
                </div>
                <h2 className="mt-3 font-display text-lg font-extrabold text-juba-ink">
                  {svc.title}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{svc.summary}</p>

                <div className="mt-3 flex items-center gap-3 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1 font-semibold text-savanna-700">
                    <Star className="h-3.5 w-3.5 fill-savanna-400 text-savanna-500" />
                    {Number(svc.averageRating || 0).toFixed(1)} ({svc.reviewCount})
                  </span>
                  {svc.location?.neighbourhood?.name && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-nile-600" />
                      {svc.location.neighbourhood.name}
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-juba-border/70 pt-4">
                <span className="text-xs font-extrabold text-nile-800">
                  {svc.priceAmount
                    ? `${svc.currency} ${Number(svc.priceAmount).toLocaleString()}`
                    : 'Contact for fees'}
                </span>
                <Link
                  href={`/services/${svc.slug}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-nile-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-nile-700"
                >
                  <CalendarCheck className="h-3.5 w-3.5" /> Book Appointment
                </Link>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
