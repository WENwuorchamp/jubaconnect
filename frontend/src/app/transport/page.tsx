'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Car, MapPin, Star, BadgeCheck, CheckCircle2, Plane } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

interface DriverVehicle {
  id: string;
  transportType: string;
  make: string;
  model: string;
  year?: number | null;
  color?: string | null;
  plateNumber: string;
  capacity: number;
}

interface DriverItem {
  id: string;
  displayName: string;
  verificationStatus: string;
  averageRating: number;
  completedTrips: number;
  isDemo: boolean;
  vehicles: DriverVehicle[];
}

const TRANSPORT_MODES = [
  { value: 'AIRPORT_TRANSFER', label: 'Airport Transfer (JUB)' },
  { value: 'TAXI', label: 'City Taxi' },
  { value: 'CAR_RENTAL', label: '4x4 / Car Rental' },
  { value: 'PRIVATE_DRIVER', label: 'Private Driver' },
  { value: 'MOTORCYCLE', label: 'Motorcycle (Boda-Boda)' },
  { value: 'INTERCITY', label: 'Intercity Travel' },
  { value: 'TOWING', label: 'Vehicle Towing' },
];

export default function TransportPage() {
  const { user } = useAuth();
  const [drivers, setDrivers] = useState<DriverItem[]>([]);
  const [transportType, setTransportType] = useState('AIRPORT_TRANSFER');
  const [pickupAddress, setPickupAddress] = useState('Juba International Airport (Arrivals)');
  const [dropoffAddress, setDropoffAddress] = useState('');
  const [selectedDriverId, setSelectedDriverId] = useState('');
  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<DriverItem[]>('/transport/drivers')
      .then(setDrivers)
      .catch(() => setDrivers([]));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSubmitting(true);
    setError(null);
    setConfirmation(null);
    try {
      const created = await apiFetch<{ reference: string }>('/transport/requests', {
        method: 'POST',
        body: JSON.stringify({
          transportType,
          pickupAddress,
          dropoffAddress,
          driverId: selectedDriverId || undefined,
          vehicleId: selectedVehicleId || undefined,
          passengerNotes: notes || undefined,
        }),
      });
      setConfirmation(`Transport request ${created.reference} submitted! Track it in Bookings.`);
      setDropoffAddress('');
      setNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit transport request');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <Badge variant="nile">Module 5 • Mobility &amp; Airport Transfers</Badge>
        <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
          Juba Transportation &amp; Mobility
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Request verified Juba International Airport transfers, city taxis, 4x4 car rentals,
          intercity travel, or roadside vehicle towing.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-5">
        {/* Request Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-3"
        >
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
            <Plane className="h-5 w-5 text-nile-700" /> Request a Ride or Transfer
          </h2>

          {confirmation && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>{confirmation}</span>
              <Link href="/bookings" className="ml-auto underline">View Trips</Link>
            </div>
          )}
          {error && <p className="rounded-xl bg-red-50 p-3 text-xs text-red-700">{error}</p>}

          <div>
            <label className="block text-xs font-semibold text-slate-700">Transport Service</label>
            <select
              value={transportType}
              onChange={(e) => setTransportType(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
            >
              {TRANSPORT_MODES.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Pickup Location</label>
            <input
              required
              value={pickupAddress}
              onChange={(e) => setPickupAddress(e.target.value)}
              placeholder="e.g., Juba International Airport or Hai Cinema"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Destination</label>
            <input
              required
              value={dropoffAddress}
              onChange={(e) => setDropoffAddress(e.target.value)}
              placeholder="e.g., Hai Malakal, Juba Town, Munuki"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Notes (Flight number, luggage, passengers)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional flight arrival time or passenger count..."
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>

          <p className="text-[11px] text-slate-500">
            Fares are confirmed directly with verified drivers before trip dispatch so no
            unverified price estimates are fabricated.
          </p>

          {user ? (
            <Button type="submit" size="lg" className="w-full" disabled={submitting}>
              {submitting ? 'Submitting Request...' : 'Request Transport'}
            </Button>
          ) : (
            <Link href="/auth/login" className="block">
              <Button type="button" size="lg" className="w-full">
                Sign In to Request Transport
              </Button>
            </Link>
          )}
        </form>

        {/* Available Drivers & Vehicles */}
        <div className="space-y-4 lg:col-span-2">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
            <Car className="h-5 w-5 text-savanna-600" /> Available Drivers &amp; Fleet
          </h2>

          {drivers.length === 0 ? (
            <p className="rounded-2xl border border-slate-200 bg-white p-6 text-xs text-slate-500">
              No drivers listed yet. Re-run `npm run db:seed` to load demo drivers.
            </p>
          ) : (
            drivers.map((driver) => (
              <div
                key={driver.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <p className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                    {driver.displayName}
                    {driver.verificationStatus === 'VERIFIED' && (
                      <BadgeCheck className="h-4 w-4 text-nile-600" />
                    )}
                  </p>
                  {driver.isDemo && <Badge variant="demo">Demo</Badge>}
                </div>
                <p className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {driver.averageRating.toFixed(1)} • {driver.completedTrips} completed trips
                </p>

                <div className="mt-3 space-y-2">
                  {driver.vehicles.map((v) => {
                    const selected = selectedVehicleId === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => {
                          setSelectedDriverId(driver.id);
                          setSelectedVehicleId(v.id);
                          setTransportType(v.transportType);
                        }}
                        className={`flex w-full items-center justify-between rounded-xl border p-3 text-left text-xs transition-colors ${
                          selected
                            ? 'border-nile-600 bg-nile-50'
                            : 'border-slate-200 hover:border-nile-300'
                        }`}
                      >
                        <div>
                          <p className="font-bold text-slate-900">
                            {v.make} {v.model}
                          </p>
                          <p className="text-slate-500">
                            {v.transportType.replace('_', ' ')} • {v.capacity} seats • {v.plateNumber}
                          </p>
                        </div>
                        <MapPin className="h-4 w-4 text-nile-700" />
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
