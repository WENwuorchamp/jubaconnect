'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { MapPin, Star, Clock, Heart, BadgeCheck } from 'lucide-react';
import { ServiceListing } from '@/types';
import { Badge } from '@/components/ui/Badge';
import { formatPrice } from '@/lib/cn';
import { CategoryIcon } from './CategoryIcon';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';

interface ServiceCardProps {
  service: ServiceListing;
  onSelect?: (service: ServiceListing) => void;
}

function getCategoryBannerStyle(slug: string): string {
  switch (slug) {
    case 'healthcare-medical':
      return 'from-[#0E4F45] via-[#146B5C] to-[#0B3B35]';
    case 'accommodation-housing':
      return 'from-[#163452] via-[#1C4A70] to-[#0E263D]';
    case 'restaurants-food-delivery':
      return 'from-[#7C2D12] via-[#9A3B16] to-[#5B210B]';
    case 'transportation-mobility':
      return 'from-[#1E2F4D] via-[#2A426B] to-[#132036]';
    case 'professional-domestic-services':
      return 'from-[#1B4D3E] via-[#24634F] to-[#12362B]';
    case 'vehicle-services':
      return 'from-[#4A3222] via-[#6B472E] to-[#332217]';
    case 'telecom-technology':
      return 'from-[#13425E] via-[#1B5C82] to-[#0D2E42]';
    default:
      return 'from-[#0C3D4A] via-[#145566] to-[#092C36]';
  }
}

export function ServiceCard({ service, onSelect }: ServiceCardProps) {
  const { user } = useAuth();
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleToggleFavorite = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user || saving) return;

    setSaving(true);
    try {
      if (saved) {
        await apiFetch(`/favorites/${service.id}`, { method: 'DELETE' });
        setSaved(false);
      } else {
        await apiFetch(`/favorites/${service.id}`, { method: 'POST' });
        setSaved(true);
      }
    } catch {
      // Ignore transient errors on quick toggle
    } finally {
      setSaving(false);
    }
  };

  const providerLabel =
    service.business?.name ||
    service.provider?.user?.profile?.displayName ||
    service.provider?.profession ||
    'JubaConnect Provider';

  const isVerified =
    service.business?.verificationStatus === 'VERIFIED' ||
    service.provider?.verificationStatus === 'VERIFIED';

  const bannerGradient = getCategoryBannerStyle(service.category.slug);

  return (
    <Link
      href={`/services/${service.slug}`}
      onClick={() => onSelect?.(service)}
      className="group flex flex-col overflow-hidden rounded-2xl border border-[#C8BFB0] bg-[#F4EFE6] shadow-md transition-all duration-200 hover:-translate-y-1 hover:border-savanna-500 hover:shadow-xl"
    >
      {/* Category-Aware Visual Header Banner (Shows real uploaded photo if present!) */}
      <div
        className={`relative flex h-36 items-end justify-between overflow-hidden bg-gradient-to-br ${bannerGradient} p-4 text-[#F8F5EE]`}
      >
        {service.imageUrls?.[0] && (
          <>
            <img
              src={service.imageUrls[0]}
              alt={service.title}
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-black/35" />
          </>
        )}
        <div className="absolute left-3 top-3 z-10 flex flex-wrap items-center gap-1.5">
          {service.isDemo && <Badge variant="demo">Demo Data</Badge>}
          <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/25 px-2.5 py-0.5 font-sans text-[11px] font-semibold tracking-wide text-[#F7F3EA] backdrop-blur-sm">
            <CategoryIcon name={service.category.icon} className="h-3 w-3 text-savanna-400" />
            {service.category.name}
          </span>
        </div>

        {user && (
          <button
            type="button"
            onClick={handleToggleFavorite}
            aria-label="Save to favorites"
            className="absolute right-3 top-3 rounded-full bg-black/25 p-1.5 text-white backdrop-blur-sm transition-colors hover:bg-black/45"
          >
            <Heart className={`h-4 w-4 ${saved ? 'fill-rose-400 text-rose-400' : ''}`} />
          </button>
        )}

        <div className="relative z-10 flex w-full items-center justify-between text-xs">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${
              service.isOpenNow
                ? 'bg-emerald-500/25 text-emerald-100 ring-1 ring-emerald-300/30'
                : 'bg-black/40 text-stone-300'
            }`}
          >
            <Clock className="h-3 w-3" />
            {service.isOpenNow ? 'Open now' : 'Closed'}
          </span>

          <span className="inline-flex items-center gap-1 rounded-full bg-black/40 px-2.5 py-0.5 font-display font-bold text-amber-300">
            <Star className="h-3 w-3 fill-amber-300" />
            {service.averageRating > 0 ? service.averageRating.toFixed(1) : 'New'}
            {service.reviewCount > 0 && (
              <span className="font-sans text-[11px] font-medium text-stone-200">
                ({service.reviewCount})
              </span>
            )}
          </span>
        </div>
      </div>

      {/* Card Body with Outfit Display Title & Warm Sandstone Surface */}
      <div className="flex flex-1 flex-col bg-[#F4EFE6] p-4">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#4B5E66]">
          <span className="truncate">{providerLabel}</span>
          {isVerified && <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-nile-700" />}
        </div>

        <h3 className="mt-1.5 line-clamp-1 font-display text-[15.5px] font-bold leading-snug tracking-tight text-[#10242A] transition-colors group-hover:text-nile-700">
          {service.title}
        </h3>

        <p className="mt-1.5 line-clamp-2 flex-1 font-sans text-[12.5px] leading-relaxed text-[#46565E]">
          {service.summary}
        </p>

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#DCD4C6] pt-3">
          <div className="flex min-w-0 items-center gap-1 text-xs font-medium text-[#475860]">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-savanna-700" />
            <span className="truncate">
              {service.location?.neighbourhood?.name || 'Juba City'}
            </span>
          </div>
          <span className="shrink-0 rounded-lg bg-nile-800 px-2.5 py-1 font-display text-xs font-bold tracking-wide text-[#F7F3EA] shadow-sm">
            {formatPrice(service.priceAmount, service.currency, service.priceUnit)}
          </span>
        </div>
      </div>
    </Link>
  );
}
