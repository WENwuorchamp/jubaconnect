'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  BadgeCheck,
  MapPin,
  Phone,
  Globe,
  Mail,
  Star,
  Clock,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { ServiceListing } from '@/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ServiceCard } from '@/components/home/ServiceCard';

interface BusinessDetail {
  id: string;
  name: string;
  slug: string;
  tagline?: string | null;
  description: string;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  operatingHours?: Record<string, string> | null;
  verificationStatus: string;
  averageRating: number;
  reviewCount: number;
  isDemo: boolean;
  locations: {
    id: string;
    addressLine: string;
    landmark?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    neighbourhood?: { name: string } | null;
  }[];
  services: ServiceListing[];
}

export default function BusinessProfilePage() {
  const params = useParams<{ slug: string }>();
  const [business, setBusiness] = useState<BusinessDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!params?.slug) return;
    apiFetch<BusinessDetail>(`/providers/businesses/${params.slug}`)
      .then(setBusiness)
      .catch(() => setBusiness(null))
      .finally(() => setLoading(false));
  }, [params?.slug]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="h-56 animate-pulse rounded-3xl bg-slate-200" />
      </div>
    );
  }

  if (!business) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Business profile not found</h1>
        <Link href="/explore" className="mt-4 inline-block">
          <Button>Back to Directory</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        href="/explore"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-nile-700 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Explore Juba
      </Link>

      {/* Business Hero Card */}
      <div className="mt-5 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="relative bg-nile-900 p-8 text-white">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-25"
            style={{ backgroundImage: "url('/images/juba-city-watermark.jpg')" }}
          />
          <div className="relative">
            <div className="flex flex-wrap items-center gap-2">
              {business.verificationStatus === 'VERIFIED' ? (
                <Badge variant="success">
                  <BadgeCheck className="h-3.5 w-3.5" /> Verified Business
                </Badge>
              ) : (
                <Badge variant="savanna">Verification: {business.verificationStatus}</Badge>
              )}
              {business.isDemo && <Badge variant="demo">Demo Sample Business</Badge>}
            </div>

            <h1 className="mt-3 text-3xl font-extrabold">{business.name}</h1>
            {business.tagline && <p className="mt-1 text-sm text-nile-100">{business.tagline}</p>}

            <div className="mt-5 flex flex-wrap items-center gap-5 text-xs text-nile-100">
              <span className="inline-flex items-center gap-1.5 text-amber-300 font-semibold">
                <Star className="h-4 w-4 fill-amber-300" />
                {business.averageRating > 0 ? business.averageRating.toFixed(1) : 'New'} ({business.reviewCount} reviews)
              </span>
              {business.locations[0] && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-savanna-400" />
                  {business.locations[0].addressLine}
                  {business.locations[0].neighbourhood
                    ? `, ${business.locations[0].neighbourhood.name}`
                    : ''}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="grid gap-8 p-8 md:grid-cols-3">
          <div className="space-y-4 md:col-span-2">
            <h2 className="text-lg font-bold text-slate-900">About</h2>
            <p className="text-sm leading-relaxed text-slate-600">{business.description}</p>

            {business.operatingHours && Object.keys(business.operatingHours).length > 0 && (
              <div className="pt-2">
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                  <Clock className="h-4 w-4 text-nile-700" /> Operating Hours
                </h3>
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
                  {Object.entries(business.operatingHours).map(([day, hours]) => (
                    <div key={day} className="rounded-lg bg-slate-50 px-3 py-2">
                      <span className="font-bold text-slate-800">{day}:</span>{' '}
                      <span className="text-slate-600">{hours}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-xs">
            <h3 className="text-sm font-bold text-slate-900">Contact &amp; Location</h3>
            {business.phone && (
              <p className="flex items-center gap-2 text-slate-700">
                <Phone className="h-4 w-4 text-nile-700" /> {business.phone}
              </p>
            )}
            {business.email && (
              <p className="flex items-center gap-2 text-slate-700">
                <Mail className="h-4 w-4 text-nile-700" /> {business.email}
              </p>
            )}
            {business.website && (
              <a
                href={business.website}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 font-semibold text-nile-700 hover:underline"
              >
                <Globe className="h-4 w-4" /> Visit Website
              </a>
            )}
            <div className="pt-2">
              <Link href="/map">
                <Button variant="outline" size="sm" className="w-full">
                  <MapPin className="h-4 w-4" /> View on Juba City Map
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Business Services */}
      <section className="mt-10">
        <h2 className="text-xl font-extrabold text-slate-900">
          Services Offered ({business.services.length})
        </h2>
        {business.services.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No active services published yet.</p>
        ) : (
          <div className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {business.services.map((service) => (
              <ServiceCard key={service.id} service={service} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
