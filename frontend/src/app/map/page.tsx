'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  MapPin,
  Navigation,
  Search,
  ExternalLink,
  Info,
  BadgeCheck,
  Compass,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { Neighbourhood, ServiceCategory } from '@/types';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { formatPrice } from '@/lib/cn';
import type { MapMarkerItem } from '@/components/map/JubaCityMap';

const JubaCityMap = dynamic(
  () => import('@/components/map/JubaCityMap').then((mod) => mod.JubaCityMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[460px] w-full items-center justify-center rounded-2xl border border-slate-200 bg-slate-100 text-sm text-slate-500 lg:h-[620px]">
        Loading Interactive Juba OpenStreetMap...
      </div>
    ),
  }
);

interface MapPayload {
  viewportCenter: { lat: number; lng: number };
  total: number;
  pinnedCount: number;
  unpinnedCount: number;
  markers: MapMarkerItem[];
  unpinnedServices: MapMarkerItem[];
  coordinatePolicy: string;
}

const MAP_QUICK_CATEGORIES = [
  { slug: '', label: 'All Services' },
  { slug: 'healthcare-medical', label: 'Hospitals & Clinics' },
  { slug: 'accommodation-housing', label: 'Hotels' },
  { slug: 'restaurants-food-delivery', label: 'Restaurants' },
  { slug: 'transportation-mobility', label: 'Transport' },
  { slug: 'banking-financial-services', label: 'Banks & ATMs' },
  { slug: 'government-public-services', label: 'Government' },
  { slug: 'security-emergency', label: 'Police & Safety' },
];

export default function InteractiveMapPage() {
  const [data, setData] = useState<MapPayload | null>(null);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [neighbourhoods, setNeighbourhoods] = useState<Neighbourhood[]>([]);

  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [neighbourhood, setNeighbourhood] = useState('');
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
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
    if (userLocation) {
      params.set('lat', String(userLocation.lat));
      params.set('lng', String(userLocation.lng));
    }

    apiFetch<MapPayload>(`/map/markers?${params.toString()}`)
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [q, category, neighbourhood, userLocation]);

  const handleRequestLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus('Geolocation is not supported by your browser.');
      return;
    }
    setGeoStatus('Requesting location permission...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setGeoStatus('Location enabled — sorting nearby services by distance.');
      },
      () => {
        setGeoStatus('Location permission denied. You can still browse Juba by neighbourhood.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <Badge variant="nile">Module 3 • OpenStreetMap Interactive View</Badge>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
            Interactive Juba City Map
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Explore verified pinned locations across Juba, calculate distances from your location,
            and open turn-by-turn directions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" size="sm" onClick={handleRequestLocation}>
            <Navigation className="h-4 w-4" />
            {userLocation ? 'Update My Location' : 'Use My Location'}
          </Button>
          <Link href="/provider">
            <Button variant="outline" size="sm">
              <MapPin className="h-4 w-4" /> Pin My Business
            </Button>
          </Link>
        </div>
      </div>

      {geoStatus && (
        <p className="mt-3 text-xs font-semibold text-nile-700">{geoStatus}</p>
      )}

      {/* Search & Category Controls */}
      <div className="mt-5 space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-3">
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Find hospital, hotel, ATM, mechanic..."
              className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3 text-sm focus:border-nile-500 focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter map by category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
          >
            <option value="">All 25 Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.slug}>
                {cat.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter map by neighbourhood"
            value={neighbourhood}
            onChange={(e) => setNeighbourhood(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
          >
            <option value="">All Juba Neighbourhoods</option>
            {neighbourhoods.map((n) => (
              <option key={n.id} value={n.slug}>
                {n.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {MAP_QUICK_CATEGORIES.map((pill) => (
            <button
              key={pill.label}
              type="button"
              onClick={() => setCategory(pill.slug)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                category === pill.slug
                  ? 'bg-nile-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Map + Sidebar Split */}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <JubaCityMap
            center={data?.viewportCenter || { lat: 4.8594, lng: 31.5713 }}
            markers={data?.markers || []}
            userLocation={userLocation}
            selectedId={selectedId}
            onSelectMarker={setSelectedId}
          />
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-600">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-nile-700" />
            <span>
              {data?.coordinatePolicy ||
                'Only verified provider-submitted or administrator-approved coordinates are pinned on the map. Businesses can add exact GPS coordinates in Provider Studio.'}
            </span>
          </div>
        </div>

        {/* Side List of Pinned & Unpinned Services */}
        <div className="flex max-h-[660px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 bg-slate-50 px-4 py-3">
            <p className="text-sm font-extrabold text-slate-900">
              Nearby &amp; Listed Services ({data?.total ?? 0})
            </p>
            <p className="text-xs text-slate-500">
              {data?.pinnedCount ?? 0} verified map pins • {data?.unpinnedCount ?? 0} awaiting GPS pin
            </p>
          </div>

          <div className="flex-1 divide-y divide-slate-100 overflow-y-auto p-3">
            {loading ? (
              <p className="p-4 text-xs text-slate-500">Loading Juba locations...</p>
            ) : (
              <>
                {data?.markers.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => setSelectedId(item.id)}
                    className={`cursor-pointer rounded-xl p-3 transition-colors ${
                      selectedId === item.id ? 'bg-nile-50 ring-1 ring-nile-300' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="success">Pinned on Map</Badge>
                      {item.distanceKm !== null && (
                        <span className="text-xs font-bold text-nile-700">
                          {item.distanceKm} km
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-sm font-bold text-slate-900">{item.title}</p>
                    <p className="text-xs text-slate-500">
                      {item.location?.addressLine || item.location?.neighbourhood?.name || 'Juba'}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-xs">
                      <span className="font-semibold text-nile-800">
                        {formatPrice(item.priceAmount, item.currency, item.priceUnit)}
                      </span>
                      <div className="flex items-center gap-2">
                        {item.business && (
                          <Link
                            href={`/businesses/${item.business.slug}`}
                            className="font-semibold text-slate-600 hover:text-nile-700"
                            onClick={(e) => e.stopPropagation()}
                          >
                            Business
                          </Link>
                        )}
                        <Link
                          href={`/services/${item.slug}`}
                          className="inline-flex items-center gap-1 font-semibold text-nile-700 hover:underline"
                          onClick={(e) => e.stopPropagation()}
                        >
                          Details <ExternalLink className="h-3 w-3" />
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}

                {data && data.unpinnedServices.length > 0 && (
                  <div className="pt-3">
                    <p className="px-2 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Directory Listings (Pending GPS Pin)
                    </p>
                    {data.unpinnedServices.map((item) => (
                      <Link
                        key={item.id}
                        href={`/services/${item.slug}`}
                        className="block rounded-xl p-3 hover:bg-slate-50"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600">
                            <Compass className="h-3.5 w-3.5 text-nile-600" />
                            {item.location?.neighbourhood?.name || 'Juba City'}
                          </span>
                          {item.isDemo && <Badge variant="demo">Demo</Badge>}
                        </div>
                        <p className="mt-1 flex items-center gap-1 text-sm font-bold text-slate-900">
                          {item.title}
                          {item.business?.verificationStatus === 'VERIFIED' && (
                            <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-nile-600" />
                          )}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">{item.category.name}</p>
                      </Link>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
