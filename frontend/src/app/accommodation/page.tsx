'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Building2, MapPin, BedDouble, CheckCircle2, BadgeCheck } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { formatPrice } from '@/lib/cn';

interface UnitListing {
  id: string;
  unitName: string;
  pricePerPeriod: string | number;
  periodUnit: string;
  currency: 'SSP' | 'USD';
  maxGuests: number;
  availableUnits: number;
}

interface PropertyItem {
  id: string;
  title: string;
  slug: string;
  listingType: string;
  description: string;
  address: string;
  bedrooms?: number | null;
  bathrooms?: number | null;
  amenities: string[];
  isDemo: boolean;
  business: { name: string; slug: string; verificationStatus: string };
  neighbourhood?: { name: string } | null;
  accommodationListings: UnitListing[];
}

export default function AccommodationPage() {
  const { user } = useAuth();
  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [listingType, setListingType] = useState('');
  const [checkInDate, setCheckInDate] = useState(
    new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  );
  const [checkOutDate, setCheckOutDate] = useState(
    new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10)
  );
  const [guests, setGuests] = useState(1);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [reservingId, setReservingId] = useState<string | null>(null);

  useEffect(() => {
    const qs = listingType ? `?listingType=${listingType}` : '';
    apiFetch<PropertyItem[]>(`/accommodation/properties${qs}`)
      .then(setProperties)
      .catch(() => setProperties([]));
  }, [listingType]);

  const handleReserve = async (listingId: string) => {
    if (!user) return;
    setReservingId(listingId);
    setFeedback(null);
    try {
      const booking = await apiFetch<{ reference: string }>('/accommodation/reserve', {
        method: 'POST',
        body: JSON.stringify({
          listingId,
          checkInDate,
          checkOutDate,
          guests,
        }),
      });
      setFeedback(`Reservation ${booking.reference} submitted! Track it in Bookings.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to create reservation');
    } finally {
      setReservingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge variant="nile">Module 8 • Hotels, Apartments &amp; Real Estate</Badge>
          <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
            Accommodation &amp; Real Estate in Juba
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Compare hotels, furnished apartments, house rentals, and commercial offices across Juba
            neighbourhoods.
          </p>
        </div>

        <select
          aria-label="Filter property type"
          value={listingType}
          onChange={(e) => setListingType(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold"
        >
          <option value="">All Property Types</option>
          <option value="HOTEL_ROOM">Hotels</option>
          <option value="APARTMENT_RENT">Furnished Apartments</option>
          <option value="HOUSE_RENT">House Rentals</option>
          <option value="OFFICE_RENT">Office Spaces</option>
          <option value="PROPERTY_SALE">Properties for Sale</option>
        </select>
      </div>

      {/* Stay Dates Bar */}
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-3">
        <div>
          <label className="block text-xs font-semibold text-slate-600">Check-in / Move-in</label>
          <input
            type="date"
            value={checkInDate}
            onChange={(e) => setCheckInDate(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600">Check-out (for hotels)</label>
          <input
            type="date"
            value={checkOutDate}
            onChange={(e) => setCheckOutDate(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600">Guests</label>
          <input
            type="number"
            min={1}
            max={12}
            value={guests}
            onChange={(e) => setGuests(Number(e.target.value) || 1)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-900">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          <span>{feedback}</span>
          <Link href="/bookings" className="ml-auto underline">View My Bookings</Link>
        </div>
      )}

      {/* Property Cards */}
      <div className="space-y-6">
        {properties.map((prop) => (
          <div
            key={prop.id}
            className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="nile">{prop.listingType.replace('_', ' ')}</Badge>
                  {prop.isDemo && <Badge variant="demo">Demo</Badge>}
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600">
                    <Building2 className="h-3.5 w-3.5" /> {prop.business.name}
                    {prop.business.verificationStatus === 'VERIFIED' && (
                      <BadgeCheck className="h-3.5 w-3.5 text-nile-600" />
                    )}
                  </span>
                </div>
                <h2 className="mt-2 text-xl font-extrabold text-slate-900">{prop.title}</h2>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                  <MapPin className="h-3.5 w-3.5 text-nile-700" />
                  {prop.address} {prop.neighbourhood ? `(${prop.neighbourhood.name})` : ''}
                </p>
                <p className="mt-2 max-w-2xl text-sm text-slate-600">{prop.description}</p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {prop.amenities.map((a) => (
                    <span
                      key={a}
                      className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700"
                    >
                      {a}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Available Units */}
            <div className="mt-5 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
              {prop.accommodationListings.map((unit) => (
                <div
                  key={unit.id}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4"
                >
                  <div>
                    <p className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                      <BedDouble className="h-4 w-4 text-nile-700" /> {unit.unitName}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Up to {unit.maxGuests} guests • {unit.availableUnits} available
                    </p>
                    <p className="mt-1 text-sm font-extrabold text-nile-800">
                      {formatPrice(unit.pricePerPeriod, unit.currency, unit.periodUnit)}
                    </p>
                  </div>
                  {user ? (
                    <Button
                      size="sm"
                      disabled={reservingId === unit.id}
                      onClick={() => handleReserve(unit.id)}
                    >
                      {reservingId === unit.id ? 'Booking...' : 'Reserve'}
                    </Button>
                  ) : (
                    <Link href="/auth/login">
                      <Button size="sm" variant="outline">Sign In</Button>
                    </Link>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
