'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { Neighbourhood, ServiceCategory, ServiceListing } from '@/types';
import { ServiceCard } from '@/components/home/ServiceCard';
import { Button } from '@/components/ui/Button';

interface PaginatedServices {
  items: ServiceListing[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

function ExploreContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [neighbourhood, setNeighbourhood] = useState(searchParams.get('neighbourhood') || '');
  const [openNow, setOpenNow] = useState(searchParams.get('openNow') === 'true');
  const [minRating, setMinRating] = useState(searchParams.get('minRating') || '');
  const [sort, setSort] = useState(searchParams.get('sort') || 'featured');
  const [page, setPage] = useState(1);

  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [neighbourhoods, setNeighbourhoods] = useState<Neighbourhood[]>([]);
  const [result, setResult] = useState<PaginatedServices | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiFetch<ServiceCategory[]>('/directory/categories'),
      apiFetch<Neighbourhood[]>('/directory/neighbourhoods'),
    ])
      .then(([cats, areas]) => {
        setCategories(cats);
        setNeighbourhoods(areas);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (category) params.set('category', category);
    if (neighbourhood) params.set('neighbourhood', neighbourhood);
    if (openNow) params.set('openNow', 'true');
    if (minRating) params.set('minRating', minRating);
    if (sort) params.set('sort', sort);
    params.set('page', String(page));
    params.set('limit', '12');

    apiFetch<PaginatedServices>(`/directory/services?${params.toString()}`)
      .then(setResult)
      .catch(() => setResult({ items: [], pagination: { page: 1, limit: 12, total: 0, totalPages: 0 } }))
      .finally(() => setLoading(false));
  }, [q, category, neighbourhood, openNow, minRating, sort, page]);

  const clearFilters = () => {
    setQ('');
    setCategory('');
    setNeighbourhood('');
    setOpenNow(false);
    setMinRating('');
    setSort('featured');
    setPage(1);
    router.replace('/explore');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            Explore Juba Services
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Search and filter across all 25 city service categories and Juba neighbourhoods.
          </p>
        </div>
        <div className="text-xs font-semibold text-slate-500">
          {result ? `${result.pagination.total} matching listings` : 'Loading directory...'}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search service, business, or keyword..."
              className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3 text-sm focus:border-nile-500 focus:outline-none focus:ring-2 focus:ring-nile-500/20"
            />
          </div>

          <select
            aria-label="Category filter"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-nile-500 focus:outline-none"
          >
            <option value="">All 25 Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.slug}>
                {cat.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Neighbourhood filter"
            value={neighbourhood}
            onChange={(e) => {
              setNeighbourhood(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-nile-500 focus:outline-none"
          >
            <option value="">All Neighbourhoods</option>
            {neighbourhoods.map((n) => (
              <option key={n.id} value={n.slug}>
                {n.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort services"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-nile-500 focus:outline-none"
          >
            <option value="featured">Sort: Featured</option>
            <option value="rating">Highest Rated</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="newest">Newest First</option>
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-700">
            <span className="inline-flex items-center gap-1 text-slate-500">
              <SlidersHorizontal className="h-3.5 w-3.5" /> Quick Filters:
            </span>
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={openNow}
                onChange={(e) => {
                  setOpenNow(e.target.checked);
                  setPage(1);
                }}
                className="rounded border-slate-300 text-nile-700 focus:ring-nile-500"
              />
              Open Now
            </label>
            <select
              aria-label="Minimum rating"
              value={minRating}
              onChange={(e) => {
                setMinRating(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs"
            >
              <option value="">Any Rating</option>
              <option value="4">4.0+ Stars</option>
              <option value="4.5">4.5+ Stars</option>
            </select>
          </div>

          {(q || category || neighbourhood || openNow || minRating) && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 text-xs font-semibold text-nile-700 hover:underline"
            >
              <X className="h-3.5 w-3.5" /> Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Results Grid */}
      {loading ? (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-72 animate-pulse rounded-2xl bg-slate-200/80" />
          ))}
        </div>
      ) : result && result.items.length > 0 ? (
        <>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {result.items.map((service) => (
              <ServiceCard key={service.id} service={service} />
            ))}
          </div>

          {result.pagination.totalPages > 1 && (
            <div className="mt-10 flex items-center justify-center gap-3">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <span className="text-xs font-semibold text-slate-600">
                Page {result.pagination.page} of {result.pagination.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= result.pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </>
      ) : (
        <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="text-base font-bold text-slate-900">No services found</p>
          <p className="mt-1 text-sm text-slate-600">
            Try clearing some filters or searching for another service category in Juba.
          </p>
          <Button variant="primary" size="sm" className="mt-4" onClick={clearFilters}>
            Reset Search Filters
          </Button>
        </div>
      )}
    </div>
  );
}

export default function ExplorePage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl p-10 text-sm text-slate-500">Loading Juba directory...</div>}>
      <ExploreContent />
    </Suspense>
  );
}
