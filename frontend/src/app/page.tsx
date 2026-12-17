'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Search,
  MapPin,
  ShieldAlert,
  Compass,
  ArrowRight,
  CalendarDays,
  Megaphone,
  Building2,
  Sparkles,
  Clock,
  ChevronDown,
  ChevronUp,
  BadgeCheck,
  AlertCircle,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { COPY } from '@/lib/i18n';
import { useAuth } from '@/context/AuthContext';
import { HomepagePayload, ServiceListing } from '@/types';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { CategoryIcon } from '@/components/home/CategoryIcon';
import { ServiceCard } from '@/components/home/ServiceCard';
import { VisitorGuideModal } from '@/components/home/VisitorGuideModal';

const RECENTLY_VIEWED_KEY = 'jc_recently_viewed';

const QUICK_SEARCHES = [
  'Hospital near me',
  'Airport taxi',
  'Affordable hotel',
  'Plumber today',
  'Local restaurant',
  'Bank & ATM',
];

const CATEGORY_RECTANGLE_THEMES = [
  {
    card: 'bg-[#DCE9EC] border-[#A7C7CE] hover:border-[#0F4C5C]',
    icon: 'bg-[#0F4C5C] text-[#F5F2EB] group-hover:bg-[#082B35]',
    pill: 'bg-[#0F4C5C]/12 text-[#0C3D4A]',
    title: 'text-[#0E262E] group-hover:text-[#0F4C5C]',
  },
  {
    card: 'bg-[#F2E6D0] border-[#D8BC8C] hover:border-[#B45309]',
    icon: 'bg-[#B45309] text-[#FFFBEB] group-hover:bg-[#92400E]',
    pill: 'bg-[#B45309]/12 text-[#854D0E]',
    title: 'text-[#2D1F0D] group-hover:text-[#9A570E]',
  },
  {
    card: 'bg-[#DCEBE2] border-[#A8CBB6] hover:border-[#1B5E3F]',
    icon: 'bg-[#1B5E3F] text-[#F0FDF4] group-hover:bg-[#14472F]',
    pill: 'bg-[#1B5E3F]/12 text-[#164E35]',
    title: 'text-[#112A1F] group-hover:text-[#1B5E3F]',
  },
  {
    card: 'bg-[#EFE0D7] border-[#D7B39E] hover:border-[#9A3412]',
    icon: 'bg-[#9A3412] text-[#FFF7ED] group-hover:bg-[#7C2D12]',
    pill: 'bg-[#9A3412]/12 text-[#7C2D12]',
    title: 'text-[#2E160E] group-hover:text-[#9A3412]',
  },
  {
    card: 'bg-[#DFE4F0] border-[#B2BED9] hover:border-[#2B3A67]',
    icon: 'bg-[#2B3A67] text-[#F1F5FF] group-hover:bg-[#1D284A]',
    pill: 'bg-[#2B3A67]/12 text-[#233056]',
    title: 'text-[#141D35] group-hover:text-[#2B3A67]',
  },
  {
    card: 'bg-[#EFE0E4] border-[#D6B0BA] hover:border-[#881337]',
    icon: 'bg-[#881337] text-[#FFF1F2] group-hover:bg-[#6B0F2B]',
    pill: 'bg-[#881337]/12 text-[#781231]',
    title: 'text-[#2E111A] group-hover:text-[#881337]',
  },
];

interface SearchSuggestions {
  categories: { id: string; name: string; slug: string; icon: string }[];
  services: {
    id: string;
    title: string;
    slug: string;
    isDemo: boolean;
    category: { name: string; slug: string };
    location?: { neighbourhood?: { name: string } | null } | null;
  }[];
  neighbourhoods: { id: string; name: string; slug: string }[];
}

export default function HomePage() {
  const router = useRouter();
  const { user, language } = useAuth();
  const t = COPY[language] || COPY.en;

  const [data, setData] = useState<HomepagePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedNeighbourhood, setSelectedNeighbourhood] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<SearchSuggestions | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [visitorModalOpen, setVisitorModalOpen] = useState(false);
  const [recentlyViewed, setRecentlyViewed] = useState<ServiceListing[]>([]);

  // Load homepage data from PostgreSQL API
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    const qs = selectedNeighbourhood
      ? `?neighbourhood=${encodeURIComponent(selectedNeighbourhood)}`
      : '';

    apiFetch<HomepagePayload>(`/directory/homepage${qs}`)
      .then((payload) => {
        if (active) setData(payload);
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Could not reach JubaConnect API');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedNeighbourhood]);

  // Load recently viewed services from localStorage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem(RECENTLY_VIEWED_KEY);
      if (raw) {
        setRecentlyViewed(JSON.parse(raw));
      }
    } catch {
      // Ignore corrupt storage
    }
  }, []);

  // Debounced autocomplete suggestions
  useEffect(() => {
    if (searchQuery.trim().length < 2) {
      setSuggestions(null);
      return;
    }
    const timer = setTimeout(() => {
      apiFetch<SearchSuggestions>(
        `/directory/services/suggestions?q=${encodeURIComponent(searchQuery.trim())}`
      )
        .then(setSuggestions)
        .catch(() => setSuggestions(null));
    }, 220);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleRecordViewed = (service: ServiceListing) => {
    setRecentlyViewed((prev) => {
      const next = [service, ...prev.filter((s) => s.id !== service.id)].slice(0, 4);
      try {
        localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    if (selectedNeighbourhood) params.set('neighbourhood', selectedNeighbourhood);
    router.push(`/explore?${params.toString()}`);
  };

  const visibleCategories = useMemo(() => {
    if (!data?.categories) return [];
    return showAllCategories ? data.categories : data.categories.slice(0, 12);
  }, [data?.categories, showAllCategories]);

  return (
    <div dir={t.dir}>
      {/* HERO SECTION WITH REAL JUBA CITY AERIAL WATERMARK */}
      <section className="relative overflow-hidden bg-nile-900 text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 select-none bg-cover bg-center bg-no-repeat opacity-35"
          style={{ backgroundImage: "url('/images/juba-city-watermark.jpg')" }}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-nile-900/85 via-nile-900/70 to-slate-900/80" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(217,119,6,0.22),transparent_45%),radial-gradient(circle_at_bottom_left,rgba(33,120,141,0.35),transparent_50%)]" />

        <div className="relative mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 lg:px-8 lg:pb-20 lg:pt-16">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-nile-100 backdrop-blur-sm">
              <MapPin className="h-3.5 w-3.5 text-savanna-400" />
              <span>Juba City, South Sudan • {t.slogan}</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setVisitorModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-savanna-400/40 bg-savanna-500/20 px-3.5 py-1.5 text-xs font-semibold text-savanna-100 transition-colors hover:bg-savanna-500/30"
              >
                <Compass className="h-3.5 w-3.5" />
                {t.visitorGuideLabel}
              </button>
              <Link
                href="/emergency"
                className="inline-flex items-center gap-1.5 rounded-full bg-emergency-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-emergency-700"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                {t.emergencyLabel}
              </Link>
            </div>
          </div>

          <div className="mt-8 max-w-3xl">
            {user && (
              <p className="mb-2 text-sm font-medium text-savanna-400">
                Welcome back, {user.profile?.firstName || user.email} ({user.primaryRole.replace('_', ' ')})
              </p>
            )}
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
              {t.heroTitle}
            </h1>
            <p className="mt-4 text-base leading-relaxed text-nile-100 sm:text-lg">
              {t.heroSubtitle}
            </p>
          </div>

          {/* GLOBAL LOCATION-AWARE SEARCH BAR */}
          <form onSubmit={handleSearchSubmit} className="relative mt-8 max-w-4xl">
            <div className="flex flex-col gap-2 rounded-2xl bg-white p-2 shadow-xl sm:flex-row sm:items-center">
              {/* Neighbourhood Picker */}
              <div className="flex items-center gap-2 border-b border-slate-200 px-3 py-2 sm:w-56 sm:border-b-0 sm:border-r">
                <MapPin className="h-4 w-4 shrink-0 text-nile-700" />
                <select
                  aria-label="Filter by Juba neighbourhood"
                  value={selectedNeighbourhood}
                  onChange={(e) => setSelectedNeighbourhood(e.target.value)}
                  className="w-full bg-transparent text-sm font-semibold text-slate-800 focus:outline-none"
                >
                  <option value="">All Juba Areas</option>
                  {data?.neighbourhoods.map((n) => (
                    <option key={n.id} value={n.slug}>
                      {n.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Search Input */}
              <div className="relative flex flex-1 items-center px-3 py-2">
                <Search className="mr-2.5 h-5 w-5 shrink-0 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setShowSuggestions(true);
                  }}
                  onFocus={() => setShowSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
                  placeholder={t.searchPlaceholder}
                  className="w-full bg-transparent text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
                />
              </div>

              <Button type="submit" size="lg" className="w-full sm:w-auto">
                {t.searchButton}
              </Button>
            </div>

            {/* Autocomplete Suggestions Dropdown */}
            {showSuggestions &&
              suggestions &&
              (suggestions.services.length > 0 ||
                suggestions.categories.length > 0 ||
                suggestions.neighbourhoods.length > 0) && (
                <div className="absolute left-0 right-0 top-full z-30 mt-2 rounded-2xl border border-slate-200 bg-white p-3 text-slate-900 shadow-2xl">
                  {suggestions.categories.length > 0 && (
                    <div className="mb-2">
                      <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Categories
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {suggestions.categories.map((cat) => (
                          <Link
                            key={cat.id}
                            href={`/explore?category=${cat.slug}`}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-nile-50 px-2.5 py-1 text-xs font-semibold text-nile-800 hover:bg-nile-100"
                          >
                            <CategoryIcon name={cat.icon} className="h-3.5 w-3.5" />
                            {cat.name}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}

                  {suggestions.services.length > 0 && (
                    <div>
                      <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Services
                      </p>
                      <ul className="mt-1 divide-y divide-slate-100">
                        {suggestions.services.map((s) => (
                          <li key={s.id}>
                            <Link
                              href={`/services/${s.slug}`}
                              className="flex items-center justify-between rounded-lg px-2 py-2 text-sm hover:bg-slate-50"
                            >
                              <span className="font-medium text-slate-800">{s.title}</span>
                              <span className="text-xs text-slate-500">
                                {s.location?.neighbourhood?.name || s.category.name}
                              </span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

            {/* Quick Search Chips */}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-xs text-nile-200">Popular searches:</span>
              {QUICK_SEARCHES.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => router.push(`/explore?q=${encodeURIComponent(term)}`)}
                  className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-white transition-colors hover:bg-white/20"
                >
                  {term}
                </button>
              ))}
            </div>
          </form>
        </div>
      </section>

      {/* API CONNECTION / ERROR BANNER */}
      {error && (
        <div className="mx-auto mt-6 max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div>
                <p className="text-sm font-bold">Backend API is currently unreachable</p>
                <p className="text-xs text-amber-800">
                  Start PostgreSQL and run <code className="rounded bg-amber-100 px-1">npm run dev:backend</code> to load live city directory data. ({error})
                </p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
              Retry Connection
            </Button>
          </div>
        </div>
      )}

      {/* MAIN CONTENT CONTAINER */}
      <div className="mx-auto max-w-7xl space-y-16 px-4 py-12 sm:px-6 lg:px-8">
        {/* ALL 25 CITY SERVICE CATEGORIES */}
        <section className="rounded-3xl border border-[#C9C1B2] bg-[#DFD8CA]/90 p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <Badge variant="nile">25 City Service Verticals</Badge>
              <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-[#0D2329] sm:text-3xl">
                Explore Juba City Directory
              </h2>
              <p className="mt-1 font-sans text-sm text-[#42535A]">
                Every essential service across Juba—organized in one central platform.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {data && data.categories.length > 12 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowAllCategories((prev) => !prev)}
                >
                  {showAllCategories ? (
                    <>
                      Show Fewer <ChevronUp className="h-4 w-4" />
                    </>
                  ) : (
                    <>
                      Show All {data.categories.length} Categories <ChevronDown className="h-4 w-4" />
                    </>
                  )}
                </Button>
              )}
              <Link href="/explore">
                <Button variant="primary" size="sm">
                  {t.exploreAll} <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>

          {loading ? (
            <div className="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {Array.from({ length: 12 }).map((_, i) => (
                <div key={i} className="h-32 animate-pulse rounded-2xl bg-[#CFC7B8]" />
              ))}
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {visibleCategories.map((cat, idx) => {
                const theme = CATEGORY_RECTANGLE_THEMES[idx % CATEGORY_RECTANGLE_THEMES.length];
                return (
                  <Link
                    key={cat.id}
                    href={`/explore?category=${cat.slug}`}
                    className={`group flex flex-col justify-between rounded-2xl border p-4 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md ${theme.card}`}
                  >
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-xl shadow-sm transition-colors ${theme.icon}`}
                    >
                      <CategoryIcon name={cat.icon} className="h-5 w-5" />
                    </div>
                    <div className="mt-3.5">
                      <p
                        className={`line-clamp-2 font-display text-[13.5px] font-bold leading-snug tracking-tight transition-colors ${theme.title}`}
                      >
                        {cat.name}
                      </p>
                      <span
                        className={`mt-2 inline-block rounded-full px-2.5 py-0.5 font-sans text-[11px] font-semibold ${theme.pill}`}
                      >
                        {cat._count?.services || 0} listings
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* CITY ANNOUNCEMENTS & EMERGENCY STRIP */}
        {data && data.announcements.length > 0 && (
          <section className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Megaphone className="h-5 w-5 text-nile-700" />
                  <h2 className="text-lg font-extrabold text-slate-900">
                    Latest Juba City Announcements
                  </h2>
                </div>
                {data.announcements.some((a) => a.isDemo) && <Badge variant="demo">Demo Notices</Badge>}
              </div>
              <div className="mt-4 divide-y divide-slate-100">
                {data.announcements.map((item) => (
                  <div key={item.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={item.isEmergency ? 'danger' : 'nile'}>
                        {item.category}
                      </Badge>
                      {item.institution && (
                        <span className="text-xs font-medium text-slate-500">
                          {item.institution.name}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1.5 text-sm font-bold text-slate-900">{item.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.body}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Emergency & AI Assistant Quick Panel */}
            <div className="flex flex-col justify-between gap-4">
              <div className="rounded-2xl border border-emergency-100 bg-emergency-50 p-5">
                <div className="flex items-center gap-2 text-emergency-700">
                  <ShieldAlert className="h-5 w-5" />
                  <h3 className="text-base font-extrabold">Juba Emergency Centre</h3>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-700">
                  Instant access to hospitals, police stations, fire services, ambulance
                  information, and incident reporting.
                </p>
                <Link href="/emergency" className="mt-4 inline-block w-full">
                  <Button variant="danger" className="w-full" size="sm">
                    Open Emergency Centre
                  </Button>
                </Link>
              </div>

              <div className="rounded-2xl border border-nile-200 bg-nile-50 p-5">
                <div className="flex items-center gap-2 text-nile-800">
                  <Sparkles className="h-5 w-5 text-savanna-600" />
                  <h3 className="text-base font-extrabold">Juba AI Assistant</h3>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-700">
                  Ask in natural language for hospitals, airport taxis, accommodation, or how to
                  access public services—grounded strictly in JubaConnect&apos;s verified database.
                </p>
                <Link href="/assistant" className="mt-4 inline-block w-full">
                  <Button variant="primary" className="w-full" size="sm">
                    Ask Juba AI Assistant
                  </Button>
                </Link>
              </div>
            </div>
          </section>
        )}

        {/* POPULAR & NEARBY SERVICES */}
        <section className="rounded-3xl border border-nile-700/80 bg-gradient-to-br from-[#0D3540] via-[#103E4B] to-[#0A2932] p-6 shadow-xl sm:p-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-savanna-400/35 bg-savanna-500/20 px-3 py-1 font-sans text-xs font-semibold text-savanna-100">
                Top Rated Across Juba
              </span>
              <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-[#F7F3EA] sm:text-3xl">
                {selectedNeighbourhood
                  ? `Services in ${
                      data?.neighbourhoods.find((n) => n.slug === selectedNeighbourhood)?.name ||
                      selectedNeighbourhood
                    }`
                  : 'Popular Services in Juba'}
              </h2>
              <p className="mt-1 font-sans text-sm text-nile-200">
                {data?.popularServices.some((s) => s.isDemo) ? (
                  <>
                    Sample listings clearly tagged as{' '}
                    <span className="font-semibold text-savanna-400">DEMO DATA</span> for local
                    development &amp; verification.
                  </>
                ) : (
                  'Discover trusted businesses, accommodations, transport, and local providers across Juba.'
                )}
              </p>
            </div>
            <Link href="/explore">
              <Button variant="secondary" size="sm">
                View All Services <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>

          {loading ? (
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-72 animate-pulse rounded-2xl bg-nile-800/80" />
              ))}
            </div>
          ) : data && data.popularServices.length > 0 ? (
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {data.popularServices.map((service) => (
                <ServiceCard
                  key={service.id}
                  service={service}
                  onSelect={handleRecordViewed}
                />
              ))}
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border border-dashed border-nile-600 bg-nile-900/60 p-10 text-center">
              <p className="font-display text-sm font-bold text-[#F5F2EB]">
                No listings matched this neighbourhood filter yet.
              </p>
              <Button
                variant="secondary"
                size="sm"
                className="mt-3"
                onClick={() => setSelectedNeighbourhood('')}
              >
                Show All Juba Areas
              </Button>
            </div>
          )}
        </section>

        {/* VERTICAL SPOTLIGHTS: ACCOMMODATION, RESTAURANTS, TRANSPORT */}
        {data && (
          <section className="grid gap-8 lg:grid-cols-3">
            {[
              {
                title: 'Available Accommodation',
                href: '/explore?category=accommodation-housing',
                items: data.accommodations,
              },
              {
                title: 'Popular Restaurants',
                href: '/explore?category=restaurants-food-delivery',
                items: data.restaurants,
              },
              {
                title: 'Transportation & Airport',
                href: '/explore?category=transportation-mobility',
                items: data.transportServices,
              },
            ].map((group) => (
              <div
                key={group.title}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-extrabold text-slate-900">{group.title}</h3>
                  <Link
                    href={group.href}
                    className="text-xs font-semibold text-nile-700 hover:underline"
                  >
                    See all
                  </Link>
                </div>
                <div className="mt-4 space-y-3">
                  {group.items.length === 0 ? (
                    <p className="text-xs text-slate-500">No listings in this filter yet.</p>
                  ) : (
                    group.items.map((item) => (
                      <Link
                        key={item.id}
                        href={`/services/${item.slug}`}
                        onClick={() => handleRecordViewed(item)}
                        className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 p-3 transition-colors hover:border-nile-200 hover:bg-nile-50/40"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-sm font-bold text-slate-900">
                              {item.title}
                            </p>
                            {item.isDemo && <Badge variant="demo">Demo</Badge>}
                          </div>
                          <p className="mt-0.5 truncate text-xs text-slate-500">
                            {item.location?.neighbourhood?.name || 'Juba'} • {item.summary}
                          </p>
                        </div>
                        <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-slate-400" />
                      </Link>
                    ))
                  )}
                </div>
              </div>
            ))}
          </section>
        )}

        {/* FEATURED BUSINESSES & UPCOMING EVENTS */}
        {data && (
          <section className="grid gap-8 lg:grid-cols-2">
            {/* Featured Businesses */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-nile-700" />
                  <h2 className="text-lg font-extrabold text-slate-900">Featured Businesses</h2>
                </div>
                <Link href="/auth/register?role=BUSINESS_OWNER" className="text-xs font-semibold text-nile-700 hover:underline">
                  List your business
                </Link>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {data.featuredBusinesses.map((biz) => (
                  <Link
                    key={biz.id}
                    href={`/businesses/${biz.slug}`}
                    className="rounded-xl border border-slate-100 p-4 transition-colors hover:border-nile-300 hover:bg-nile-50/30"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-sm font-bold text-slate-900">
                        {biz.name}
                        {biz.verificationStatus === 'VERIFIED' && (
                          <BadgeCheck className="h-4 w-4 text-nile-600" />
                        )}
                      </span>
                      {biz.isDemo && <Badge variant="demo">Demo</Badge>}
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                      {biz.tagline || biz.description}
                    </p>
                    <p className="mt-2 text-[11px] font-medium text-slate-500">
                      {biz.locations?.[0]?.neighbourhood?.name || 'Juba City'} •{' '}
                      {biz._count?.services || 0} services
                    </p>
                  </Link>
                ))}
              </div>
            </div>

            {/* Upcoming Events */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CalendarDays className="h-5 w-5 text-savanna-600" />
                  <h2 className="text-lg font-extrabold text-slate-900">Upcoming Events in Juba</h2>
                </div>
                <Link href="/explore?category=events-venue-booking" className="text-xs font-semibold text-nile-700 hover:underline">
                  Browse events
                </Link>
              </div>
              <div className="mt-4 space-y-3">
                {data.upcomingEvents.length === 0 ? (
                  <p className="text-sm text-slate-500">No upcoming events scheduled yet.</p>
                ) : (
                  data.upcomingEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-start justify-between gap-4 rounded-xl border border-slate-100 p-4"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <Badge variant="savanna">{ev.category}</Badge>
                          {ev.isDemo && <Badge variant="demo">Demo</Badge>}
                        </div>
                        <h3 className="mt-1.5 text-sm font-bold text-slate-900">{ev.title}</h3>
                        <p className="mt-0.5 text-xs text-slate-600">
                          {ev.venueName} • {ev.venueAddress}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-xs font-bold text-nile-700">
                          {new Date(ev.startAt).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {Number(ev.ticketPrice) === 0
                            ? 'Free Entry'
                            : `${ev.currency} ${Number(ev.ticketPrice).toLocaleString()}`}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>
        )}

        {/* RECENTLY VIEWED SERVICES */}
        {recentlyViewed.length > 0 && (
          <section>
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-nile-700" />
              <h2 className="text-xl font-extrabold text-slate-900">Recently Viewed Services</h2>
            </div>
            <div className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {recentlyViewed.map((service) => (
                <ServiceCard key={service.id} service={service} />
              ))}
            </div>
          </section>
        )}

        {/* PROVIDER & VISITOR CALL TO ACTION */}
        <section className="rounded-3xl bg-nile-800 p-8 text-white shadow-lg sm:p-10">
          <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-extrabold sm:text-3xl">
                Grow your business or offer your skills across Juba City
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-nile-100">
                Join JubaConnect as a verified business owner, hotel, restaurant, driver, or
                independent technician (electrician, plumber, mechanic, tutor) and connect with
                residents and visitors daily.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/auth/register?role=BUSINESS_OWNER">
                <Button variant="secondary" size="lg">
                  Register Business
                </Button>
              </Link>
              <Link href="/auth/register?role=SERVICE_PROVIDER">
                <Button variant="outline" size="lg" className="border-white/30 bg-white/10 text-white hover:bg-white/20">
                  Join as Technician
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </div>

      <VisitorGuideModal open={visitorModalOpen} onClose={() => setVisitorModalOpen(false)} />
    </div>
  );
}
