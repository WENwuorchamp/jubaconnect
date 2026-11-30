'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CalendarCheck,
  Car,
  ShoppingBag,
  UtensilsCrossed,
  CheckCircle2,
  ClipboardList,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { formatPrice } from '@/lib/cn';

interface BookingRecord {
  id: string;
  reference: string;
  bookingType: string;
  status: string;
  paymentStatus: string;
  scheduledDate: string;
  scheduledTimeSlot?: string | null;
  totalAmount: string | number;
  currency: 'SSP' | 'USD';
  customerNotes?: string | null;
  business?: { name: string; slug: string } | null;
  user?: { email: string; profile?: { displayName?: string | null } | null };
  items: { id: string; title: string; quantity: number }[];
}

interface OrderRecord {
  id: string;
  orderNumber: string;
  status: string;
  fulfillmentType: string;
  totalAmount: string | number;
  currency: 'SSP' | 'USD';
  createdAt: string;
  business?: { name: string };
  restaurant?: { business: { name: string } };
  items: { id: string; quantity: number; product?: { name: string }; menu?: { name: string } }[];
}

interface TransportRecord {
  id: string;
  reference: string;
  transportType: string;
  pickupAddress: string;
  dropoffAddress: string;
  status: string;
  createdAt: string;
  driver?: { user: { profile?: { displayName?: string | null } | null } } | null;
}

type TabKey = 'bookings' | 'provider' | 'marketplace' | 'food' | 'transport';

function statusBadgeVariant(status: string): 'success' | 'savanna' | 'danger' | 'nile' | 'default' {
  if (['CONFIRMED', 'COMPLETED', 'DELIVERED'].includes(status)) return 'success';
  if (['PENDING', 'PREPARING'].includes(status)) return 'savanna';
  if (['REJECTED', 'CANCELLED'].includes(status)) return 'danger';
  if (['IN_PROGRESS', 'OUT_FOR_DELIVERY'].includes(status)) return 'nile';
  return 'default';
}

export default function BookingsHubPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [tab, setTab] = useState<TabKey>('bookings');
  const [myBookings, setMyBookings] = useState<BookingRecord[]>([]);
  const [providerBookings, setProviderBookings] = useState<BookingRecord[]>([]);
  const [marketOrders, setMarketOrders] = useState<OrderRecord[]>([]);
  const [foodOrders, setFoodOrders] = useState<OrderRecord[]>([]);
  const [trips, setTrips] = useState<TransportRecord[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  const isProvider =
    user && ['BUSINESS_OWNER', 'SERVICE_PROVIDER', 'ADMIN'].includes(user.primaryRole);

  const loadAll = async () => {
    const [mine, mkt, food, trp] = await Promise.all([
      apiFetch<BookingRecord[]>('/bookings/mine').catch(() => []),
      apiFetch<OrderRecord[]>('/marketplace/orders/mine').catch(() => []),
      apiFetch<OrderRecord[]>('/food/orders/mine').catch(() => []),
      apiFetch<TransportRecord[]>('/transport/requests/mine').catch(() => []),
    ]);
    setMyBookings(mine);
    setMarketOrders(mkt);
    setFoodOrders(food);
    setTrips(trp);

    if (isProvider) {
      apiFetch<BookingRecord[]>('/bookings/provider')
        .then(setProviderBookings)
        .catch(() => setProviderBookings([]));
    }
  };

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/auth/login');
      return;
    }
    if (user) {
      loadAll();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, loading]);

  const handleBookingStatus = async (bookingId: string, status: string) => {
    setFeedback(null);
    try {
      await apiFetch(`/bookings/${bookingId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setFeedback(`Booking status updated to ${status}.`);
      await loadAll();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to update booking');
    }
  };

  const handlePayBooking = async (bookingId: string, method: 'CASH' | 'BANK_TRANSFER') => {
    setFeedback(null);
    try {
      const payment = await apiFetch<{ receiptNumber: string }>('/payments/initiate', {
        method: 'POST',
        body: JSON.stringify({ bookingId, method }),
      });
      setFeedback(`Payment receipt ${payment.receiptNumber} created (${method.replace('_', ' ')}). View in Inbox -> Receipts.`);
      await loadAll();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to initiate payment');
    }
  };

  if (loading || !user) {
    return <div className="p-12 text-center text-sm text-slate-500">Loading your bookings...</div>;
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge variant="nile">Phase 3 • Universal Transactions Hub</Badge>
          <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
            Bookings, Orders &amp; Trips
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track reservations, provider requests, marketplace checkouts, food delivery, and Juba
            transport trips in one place.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/transport"><Button variant="outline" size="sm">Book Ride</Button></Link>
          <Link href="/marketplace"><Button variant="outline" size="sm">Marketplace</Button></Link>
          <Link href="/food"><Button variant="outline" size="sm">Order Food</Button></Link>
        </div>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" /> {feedback}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { key: 'bookings' as const, label: `My Bookings (${myBookings.length})`, icon: CalendarCheck },
          ...(isProvider
            ? [{ key: 'provider' as const, label: `Incoming Requests (${providerBookings.length})`, icon: ClipboardList }]
            : []),
          { key: 'marketplace' as const, label: `Shop Orders (${marketOrders.length})`, icon: ShoppingBag },
          { key: 'food' as const, label: `Food Orders (${foodOrders.length})`, icon: UtensilsCrossed },
          { key: 'transport' as const, label: `Transport (${trips.length})`, icon: Car },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                tab === item.key
                  ? 'bg-nile-700 text-white'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {tab === 'bookings' && (
        <div className="space-y-3">
          {myBookings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="text-sm font-bold text-slate-800">No bookings yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Explore Juba services or accommodations to create your first reservation.
              </p>
              <Link href="/explore" className="mt-4 inline-block">
                <Button size="sm">Explore Services</Button>
              </Link>
            </div>
          ) : (
            myBookings.map((b) => (
              <div
                key={b.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-nile-700">{b.reference}</span>
                    <Badge variant={statusBadgeVariant(b.status)}>{b.status}</Badge>
                    <Badge variant="default">{b.bookingType}</Badge>
                  </div>
                  <h3 className="mt-1.5 text-base font-bold text-slate-900">
                    {b.items[0]?.title || 'Service Booking'}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Scheduled: {new Date(b.scheduledDate).toLocaleDateString()}{' '}
                    {b.scheduledTimeSlot ? `at ${b.scheduledTimeSlot}` : ''} • Total:{' '}
                    <strong className="text-slate-800">
                      {formatPrice(b.totalAmount, b.currency)}
                    </strong>
                  </p>
                </div>
                {['PENDING', 'CONFIRMED'].includes(b.status) && (
                  <div className="flex flex-wrap gap-2">
                    {b.paymentStatus === 'UNPAID' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => handlePayBooking(b.id, 'CASH')}
                      >
                        Pay (Cash Receipt)
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleBookingStatus(b.id, 'CANCELLED')}
                    >
                      Cancel Booking
                    </Button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'provider' && isProvider && (
        <div className="space-y-3">
          {providerBookings.length === 0 ? (
            <p className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No incoming customer bookings yet.
            </p>
          ) : (
            providerBookings.map((b) => (
              <div
                key={b.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-nile-700">{b.reference}</span>
                    <Badge variant={statusBadgeVariant(b.status)}>{b.status}</Badge>
                  </div>
                  <h3 className="mt-1 text-base font-bold text-slate-900">
                    {b.items[0]?.title || b.bookingType}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Customer: {b.user?.profile?.displayName || b.user?.email} • Date:{' '}
                    {new Date(b.scheduledDate).toLocaleDateString()} •{' '}
                    {formatPrice(b.totalAmount, b.currency)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {b.status === 'PENDING' && (
                    <>
                      <Button size="sm" onClick={() => handleBookingStatus(b.id, 'CONFIRMED')}>
                        Accept
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => handleBookingStatus(b.id, 'REJECTED')}
                      >
                        Reject
                      </Button>
                    </>
                  )}
                  {b.status === 'CONFIRMED' && (
                    <Button size="sm" onClick={() => handleBookingStatus(b.id, 'IN_PROGRESS')}>
                      Start Job
                    </Button>
                  )}
                  {b.status === 'IN_PROGRESS' && (
                    <Button size="sm" onClick={() => handleBookingStatus(b.id, 'COMPLETED')}>
                      Mark Completed
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'marketplace' && (
        <div className="space-y-3">
          {marketOrders.length === 0 ? (
            <p className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No marketplace orders yet. Visit the <Link href="/marketplace" className="font-bold text-nile-700 underline">Marketplace</Link>.
            </p>
          ) : (
            marketOrders.map((o) => (
              <div key={o.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-nile-700">{o.orderNumber}</span>
                    <Badge variant={statusBadgeVariant(o.status)}>{o.status}</Badge>
                    <Badge variant="default">{o.fulfillmentType}</Badge>
                  </div>
                  <span className="text-sm font-extrabold text-nile-800">
                    {formatPrice(o.totalAmount, o.currency)}
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-600">
                  Seller: {o.business?.name} • Items:{' '}
                  {o.items.map((i) => `${i.quantity}x ${i.product?.name}`).join(', ')}
                </p>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'food' && (
        <div className="space-y-3">
          {foodOrders.length === 0 ? (
            <p className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No food orders yet. Browse <Link href="/food" className="font-bold text-nile-700 underline">Juba Restaurants</Link>.
            </p>
          ) : (
            foodOrders.map((o) => (
              <div key={o.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-nile-700">{o.orderNumber}</span>
                    <Badge variant={statusBadgeVariant(o.status)}>{o.status}</Badge>
                    <Badge variant="default">{o.fulfillmentType}</Badge>
                  </div>
                  <span className="text-sm font-extrabold text-nile-800">
                    {formatPrice(o.totalAmount, o.currency)}
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-600">
                  Restaurant: {o.restaurant?.business.name} •{' '}
                  {o.items.map((i) => `${i.quantity}x ${i.menu?.name}`).join(', ')}
                </p>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'transport' && (
        <div className="space-y-3">
          {trips.length === 0 ? (
            <p className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No transport requests yet. Book an airport transfer or taxi on{' '}
              <Link href="/transport" className="font-bold text-nile-700 underline">Transport</Link>.
            </p>
          ) : (
            trips.map((t) => (
              <div key={t.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-nile-700">{t.reference}</span>
                  <Badge variant={statusBadgeVariant(t.status)}>{t.status}</Badge>
                  <Badge variant="nile">{t.transportType.replace('_', ' ')}</Badge>
                </div>
                <p className="mt-2 text-sm font-bold text-slate-900">
                  {t.pickupAddress} → {t.dropoffAddress}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Driver: {t.driver?.user.profile?.displayName || 'Pending driver assignment'} •{' '}
                  {new Date(t.createdAt).toLocaleString()}
                </p>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
